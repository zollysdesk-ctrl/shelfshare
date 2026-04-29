-- =====================================================
-- ShelfShare — initial schema
-- Migration: 0001_init.sql
-- =====================================================
-- Postgres extensions
create extension if not exists "uuid-ossp";
create extension if not exists "postgis";  -- for geo-search ("books near me")
create extension if not exists "pg_trgm";  -- fuzzy text search on titles/authors

-- =====================================================
-- profiles
-- One row per authenticated user (auth.users handles auth itself).
-- Created automatically via trigger on auth.users insert.
-- =====================================================
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  username        text unique not null check (char_length(username) between 3 and 30),
  display_name    text,
  avatar_url      text,
  bio             text check (char_length(bio) <= 500),
  -- Approximate location only — we store a coarse point so users don't reveal home address
  -- Real pickup address is shared 1-on-1 once a claim is confirmed.
  approx_location geography(point, 4326),
  city            text,
  ratings_enabled boolean not null default true, -- per-user opt-in to ratings
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index profiles_approx_location_idx on public.profiles using gist (approx_location);
create index profiles_username_idx on public.profiles using gin (username gin_trgm_ops);

-- Auto-create a profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    -- Default username = first part of email + 4 random chars; user can change it later
    coalesce(
      split_part(new.email, '@', 1) || '_' || substr(md5(random()::text), 1, 4),
      'user_' || substr(md5(random()::text), 1, 8)
    ),
    new.raw_user_meta_data->>'display_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================
-- books (listings)
-- A "book" here = a physical copy someone is offering, not a catalog entry.
-- =====================================================
create type public.listing_status as enum (
  'available',  -- visible, claimable
  'claimed',    -- someone has an active claim
  'gone',       -- handoff complete
  'withdrawn'   -- giver removed it
);

create type public.handoff_method as enum (
  'porch_pickup',     -- giver leaves it out, taker grabs
  'scheduled_meetup', -- coordinate via in-app chat
  'either'            -- giver flexible
);

create table public.books (
  id              uuid primary key default uuid_generate_v4(),
  giver_id        uuid not null references public.profiles(id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 300),
  author          text check (char_length(author) <= 200),
  isbn            text check (isbn ~ '^[0-9X-]+$'),
  description     text check (char_length(description) <= 2000),
  condition       text check (condition in ('new','like_new','good','fair','poor')),
  cover_image_url text,
  -- Pricing: 0 = free; otherwise small dollar amount in cents
  price_cents     int not null default 0 check (price_cents >= 0 and price_cents <= 5000),
  handoff_method  handoff_method not null default 'either',
  -- Pickup point — coarse (neighborhood-level) until claim is confirmed
  pickup_location geography(point, 4326) not null,
  pickup_city     text,
  status          listing_status not null default 'available',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  gone_at         timestamptz
);

create index books_pickup_location_idx on public.books using gist (pickup_location);
create index books_status_idx on public.books (status) where status = 'available';
create index books_giver_idx on public.books (giver_id);
create index books_title_trgm_idx on public.books using gin (title gin_trgm_ops);
create index books_author_trgm_idx on public.books using gin (author gin_trgm_ops);

-- =====================================================
-- claims
-- A taker requests/claims a book. One active claim per book at a time.
-- =====================================================
create type public.claim_status as enum (
  'pending',    -- taker requested, giver hasn't responded
  'accepted',   -- giver accepted; in-progress handoff
  'completed',  -- handoff done
  'cancelled',  -- either party cancelled
  'declined'    -- giver said no
);

create table public.claims (
  id            uuid primary key default uuid_generate_v4(),
  book_id       uuid not null references public.books(id) on delete cascade,
  taker_id      uuid not null references public.profiles(id) on delete cascade,
  giver_id      uuid not null references public.profiles(id) on delete cascade, -- denormalized for RLS perf
  status        claim_status not null default 'pending',
  message       text check (char_length(message) <= 500), -- initial note from taker
  -- Stripe payment intent if the listing is paid
  stripe_payment_intent_id text,
  payment_status text check (payment_status in ('none','pending','succeeded','refunded','failed')) default 'none',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz,
  constraint claims_distinct_parties check (taker_id <> giver_id)
);

-- Only one non-terminal claim per book at a time
create unique index claims_one_active_per_book
  on public.claims (book_id)
  where status in ('pending', 'accepted');

create index claims_taker_idx on public.claims (taker_id);
create index claims_giver_idx on public.claims (giver_id);
create index claims_book_idx on public.claims (book_id);

-- Keep books.status in sync with active claim status
create or replace function public.sync_book_status()
returns trigger
language plpgsql
as $$
begin
  if (tg_op = 'INSERT' and new.status in ('pending','accepted')) then
    update public.books set status = 'claimed', updated_at = now() where id = new.book_id;
  elsif (tg_op = 'UPDATE') then
    if new.status = 'completed' then
      update public.books set status = 'gone', gone_at = now(), updated_at = now() where id = new.book_id;
    elsif new.status in ('cancelled','declined') and old.status in ('pending','accepted') then
      -- Free the book back up if no other active claim exists
      update public.books b
        set status = 'available', updated_at = now()
        where b.id = new.book_id
          and not exists (
            select 1 from public.claims c
            where c.book_id = b.id
              and c.status in ('pending','accepted')
              and c.id <> new.id
          );
    end if;
  end if;
  return new;
end;
$$;

create trigger claims_sync_book_status
  after insert or update on public.claims
  for each row execute function public.sync_book_status();

-- =====================================================
-- messages
-- 1:1 chat scoped to a claim. Realtime channel = "claim:{claim_id}".
-- =====================================================
create table public.messages (
  id          uuid primary key default uuid_generate_v4(),
  claim_id    uuid not null references public.claims(id) on delete cascade,
  sender_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);

create index messages_claim_idx on public.messages (claim_id, created_at desc);

-- =====================================================
-- ratings
-- Optional bidirectional rating after a completed claim.
-- =====================================================
create table public.ratings (
  id          uuid primary key default uuid_generate_v4(),
  claim_id    uuid not null references public.claims(id) on delete cascade,
  rater_id    uuid not null references public.profiles(id) on delete cascade,
  ratee_id    uuid not null references public.profiles(id) on delete cascade,
  stars       smallint not null check (stars between 1 and 5),
  comment     text check (char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  -- One rating per direction per claim
  unique (claim_id, rater_id),
  constraint ratings_distinct_parties check (rater_id <> ratee_id)
);

create index ratings_ratee_idx on public.ratings (ratee_id);

-- =====================================================
-- updated_at trigger helper (applies to profiles, books, claims)
-- =====================================================
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger books_touch before update on public.books
  for each row execute function public.touch_updated_at();
create trigger claims_touch before update on public.claims
  for each row execute function public.touch_updated_at();

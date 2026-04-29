-- =====================================================
-- ShelfShare — Row-Level Security
-- Migration: 0002_rls.sql
--
-- RLS is the security backbone. Even if the API is bypassed,
-- the database itself enforces who can read/write what.
-- =====================================================

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.books    enable row level security;
alter table public.claims   enable row level security;
alter table public.messages enable row level security;
alter table public.ratings  enable row level security;

-- =====================================================
-- profiles
-- Anyone can read public profile info; only owner can edit.
-- =====================================================
create policy "profiles are publicly readable"
  on public.profiles for select
  using (true);

create policy "users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Inserts handled by handle_new_user() trigger, not direct insert. No insert policy needed.

-- =====================================================
-- books
-- Available listings are world-readable; only the giver can mutate.
-- =====================================================
create policy "available books are public"
  on public.books for select
  using (
    status = 'available'
    or giver_id = auth.uid()
    -- Takers can read books they've claimed
    or exists (
      select 1 from public.claims c
      where c.book_id = books.id and c.taker_id = auth.uid()
    )
  );

create policy "users can list their own books"
  on public.books for insert
  with check (auth.uid() = giver_id);

create policy "users can update their own books"
  on public.books for update
  using (auth.uid() = giver_id)
  with check (auth.uid() = giver_id);

create policy "users can delete their own books"
  on public.books for delete
  using (auth.uid() = giver_id);

-- =====================================================
-- claims
-- Visible only to the two parties on the claim.
-- =====================================================
create policy "parties can read their claims"
  on public.claims for select
  using (auth.uid() = taker_id or auth.uid() = giver_id);

create policy "takers can create claims"
  on public.claims for insert
  with check (
    auth.uid() = taker_id
    and exists (
      -- Book must exist, be available, and giver_id must match what was supplied
      select 1 from public.books b
      where b.id = book_id
        and b.status = 'available'
        and b.giver_id = claims.giver_id
        and b.giver_id <> auth.uid()
    )
  );

create policy "parties can update their claims"
  on public.claims for update
  using (auth.uid() = taker_id or auth.uid() = giver_id);

-- No delete: claims are part of the historical record. Use status='cancelled'.

-- =====================================================
-- messages
-- Only the two parties on the parent claim can read/send.
-- =====================================================
create policy "parties can read messages on their claims"
  on public.messages for select
  using (
    exists (
      select 1 from public.claims c
      where c.id = messages.claim_id
        and (c.taker_id = auth.uid() or c.giver_id = auth.uid())
    )
  );

create policy "parties can send messages on their claims"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.claims c
      where c.id = claim_id
        and (c.taker_id = auth.uid() or c.giver_id = auth.uid())
        and c.status in ('pending','accepted')  -- can't message after handoff is closed
    )
  );

create policy "senders can mark their messages as read"
  on public.messages for update
  using (
    -- The recipient (not the sender) updates read_at; recipient = the other party on the claim
    exists (
      select 1 from public.claims c
      where c.id = messages.claim_id
        and (c.taker_id = auth.uid() or c.giver_id = auth.uid())
        and messages.sender_id <> auth.uid()
    )
  );

-- =====================================================
-- ratings
-- Visible to everyone (it's a reputation system); only postable by claim parties
-- after completion, and only if the ratee has ratings_enabled.
-- =====================================================
create policy "ratings are publicly readable"
  on public.ratings for select
  using (true);

create policy "completed-claim parties can post one rating"
  on public.ratings for insert
  with check (
    auth.uid() = rater_id
    and exists (
      select 1 from public.claims c
      where c.id = claim_id
        and c.status = 'completed'
        and (
          (c.taker_id = auth.uid() and c.giver_id = ratee_id)
          or (c.giver_id = auth.uid() and c.taker_id = ratee_id)
        )
    )
    and exists (
      select 1 from public.profiles p
      where p.id = ratee_id and p.ratings_enabled = true
    )
  );

-- =====================================================
-- ShelfShare — RPC functions
-- Migration: 0003_rpc.sql
--
-- These are server-side functions clients call via supabase.rpc().
-- =====================================================

-- ---- books_nearby ----
-- Find available books within `radius_meters` of a point, ordered by distance.
-- Includes the giver's display name and average rating.
create or replace function public.books_nearby(
  lat double precision,
  lng double precision,
  radius_meters int default 5000,
  result_limit  int default 50,
  search_query  text default null,
  free_only     boolean default false
)
returns table (
  id              uuid,
  title           text,
  author          text,
  cover_image_url text,
  condition       text,
  price_cents     int,
  handoff_method  handoff_method,
  pickup_city     text,
  distance_m      double precision,
  giver_id        uuid,
  giver_username  text,
  giver_display_name text,
  giver_avg_rating numeric,
  created_at      timestamptz
)
language sql
stable
security invoker  -- runs as the calling user; RLS still applies
as $$
  with origin as (
    select st_makepoint(lng, lat)::geography as g
  )
  select
    b.id,
    b.title,
    b.author,
    b.cover_image_url,
    b.condition,
    b.price_cents,
    b.handoff_method,
    b.pickup_city,
    st_distance(b.pickup_location, origin.g) as distance_m,
    p.id as giver_id,
    p.username as giver_username,
    p.display_name as giver_display_name,
    (
      select round(avg(stars)::numeric, 2)
      from public.ratings r
      where r.ratee_id = p.id
    ) as giver_avg_rating,
    b.created_at
  from public.books b
  join public.profiles p on p.id = b.giver_id
  cross join origin
  where b.status = 'available'
    and st_dwithin(b.pickup_location, origin.g, radius_meters)
    and (search_query is null
         or b.title ilike '%' || search_query || '%'
         or b.author ilike '%' || search_query || '%')
    and (free_only = false or b.price_cents = 0)
  order by distance_m asc
  limit result_limit;
$$;

-- ---- mark_messages_read ----
-- Bulk-mark all unread messages on a claim as read for the current user.
create or replace function public.mark_messages_read(p_claim_id uuid)
returns int
language sql
volatile
security invoker
as $$
  update public.messages m
    set read_at = now()
    from public.claims c
    where m.claim_id = p_claim_id
      and m.claim_id = c.id
      and (c.taker_id = auth.uid() or c.giver_id = auth.uid())
      and m.sender_id <> auth.uid()
      and m.read_at is null
  returning 1;
$$;

-- ---- profile_stats ----
-- Aggregate stats for a user's profile page.
create or replace function public.profile_stats(p_user_id uuid)
returns table (
  books_given_count    int,
  books_received_count int,
  avg_rating           numeric,
  rating_count         int
)
language sql
stable
security invoker
as $$
  select
    (select count(*)::int from public.claims c
       where c.giver_id = p_user_id and c.status = 'completed'),
    (select count(*)::int from public.claims c
       where c.taker_id = p_user_id and c.status = 'completed'),
    (select round(avg(stars)::numeric, 2) from public.ratings r where r.ratee_id = p_user_id),
    (select count(*)::int from public.ratings r where r.ratee_id = p_user_id);
$$;

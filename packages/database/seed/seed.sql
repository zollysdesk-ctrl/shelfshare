-- =====================================================
-- Local development seed
-- Run after `supabase db reset` to populate test data.
--
-- NOTE: Uses fake UUIDs as if these users had signed up via auth.
-- In real local dev you'd sign up users first, then run this.
-- =====================================================

-- Pretend these users signed up (Supabase local auto-creates auth.users for these IDs)
-- For full local dev, sign up via the app first; this is just sketch data.

-- Demo books in NYC area, anchored on a few coordinates
insert into public.books (id, giver_id, title, author, condition, price_cents, handoff_method, pickup_location, pickup_city, status)
values
  (
    uuid_generate_v4(),
    (select id from public.profiles limit 1),
    'The Overstory',
    'Richard Powers',
    'good',
    0,
    'porch_pickup',
    st_makepoint(-73.9857, 40.7484)::geography,  -- Midtown
    'New York, NY',
    'available'
  ),
  (
    uuid_generate_v4(),
    (select id from public.profiles limit 1),
    'Pachinko',
    'Min Jin Lee',
    'like_new',
    300,
    'scheduled_meetup',
    st_makepoint(-73.9442, 40.6782)::geography,  -- Brooklyn
    'Brooklyn, NY',
    'available'
  );

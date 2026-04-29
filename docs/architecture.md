# ShelfShare — Architecture

This document explains how the pieces fit together and why each choice was made. Read it once and you'll know where to make any change.

## High-level shape

```
                 ┌──────────────────┐         ┌──────────────────┐
                 │   apps/web       │         │  apps/mobile     │
                 │   Next.js 14     │         │   Expo / RN      │
                 └─────────┬────────┘         └────────┬─────────┘
                           │                            │
                           └─────────────┬──────────────┘
                                         │  imports
                                         ▼
                              ┌─────────────────────┐
                              │ packages/shared     │
                              │  · Types            │
                              │  · Zod schemas      │
                              │  · Supabase factory │
                              └──────────┬──────────┘
                                         │
                                         ▼
                              ┌─────────────────────┐
                              │      Supabase       │
                              │  Postgres + PostGIS │
                              │  Auth · RLS         │
                              │  Storage · Realtime │
                              └──────────┬──────────┘
                                         │  webhook
                                         ▼
                                    ┌─────────┐
                                    │ Stripe  │
                                    └─────────┘
```

The trick that makes this whole thing manageable is **the shared package**. Anything that describes the domain — what a `Book` is, what makes a valid `claimCreateInput`, how to format a price — lives in exactly one place. Both apps import it. If you add a field to the books table, you update the type in `packages/shared/src/types.ts` once, and both apps see it.

## Database design

### Why one schema, not microservices

The whole app fits in five tables: `profiles`, `books`, `claims`, `messages`, `ratings`. There's no benefit to splitting these across services for v1, and Postgres makes joins cheap. The cost of premature service-splitting (network hops, eventual consistency, more deploy targets) is real; the benefit (independent scaling) doesn't apply at this size.

### Why RLS instead of an API layer

Supabase exposes the database directly to clients via a generated REST API, gated by Postgres Row-Level Security. Instead of writing a Node API that wraps every read with `if (req.user.id === book.giver_id)`, we write that rule once as a Postgres policy and the database enforces it on every query path — REST, realtime, even raw SQL from a leaked key.

The `0002_rls.sql` migration is the security boundary of the entire app. Read it carefully; it's also the most concise spec of who-can-do-what.

### The geo trick

PostGIS lets us store `pickup_location` as a `geography(point, 4326)` and ask "give me books within 5km, ordered by distance" in one indexed query. The `books_nearby()` RPC in `0003_rpc.sql` is the only function the browse screen needs — no caching, no separate search service.

We deliberately store a **coarse** pickup point (rounded to ~500m grid) on the listing itself. The exact handoff address is never written to a public table; it's exchanged in chat between the two parties after a claim. This means a leaked database dump can't be turned into a list of "people's home addresses with valuable books."

### State machines, encoded as triggers

Two pieces of business logic run as Postgres triggers rather than app code:

1. **`handle_new_user()`** — when `auth.users` gets a new row (i.e. a successful signup), automatically create a matching `profiles` row. This means web and mobile don't have to remember to do it; you literally cannot have an authenticated user without a profile.

2. **`sync_book_status()`** — keeps `books.status` consistent with the active claim. Insert a pending claim → book becomes `claimed`. Mark the claim complete → book becomes `gone`. Cancel the claim → book goes back to `available` if no other claim is active. This is enforced atomically alongside the row write, so there's no window where the UI sees inconsistent state.

The partial unique index `claims_one_active_per_book` guarantees the database can never hold two active claims on the same book. Race conditions between two simultaneous claimers result in one of them getting a constraint violation — exactly the right answer.

## Authentication flow

1. User submits sign-up form → `supabase.auth.signUp()` creates a row in `auth.users` and emails a confirmation link.
2. The trigger fires → a `profiles` row is created with a default username derived from the email.
3. User clicks the email link → arrives at `/auth/callback` (web) which calls `exchangeCodeForSession()` → session cookie is set.
4. On every web request, the Next.js middleware (`src/middleware.ts`) refreshes the session token via `supabase.auth.getUser()` so RSCs can read the user.
5. Protected routes (`/books/new`, `/messages`, `/profile`) redirect to sign-in if the middleware finds no user.
6. On mobile, the equivalent is `AuthProvider` in `src/lib/auth.tsx` which subscribes to `onAuthStateChange` and stores the session in `AsyncStorage`.

## Realtime chat

Each claim has its own Supabase Realtime channel: `claim:{claim_id}`. When a message is inserted, both parties subscribed to that channel get a `postgres_changes` event. We do an optimistic insert in the sending client and the realtime callback dedupes by `id`, so the sender sees their message instantly while the recipient gets it via the channel.

`mark_messages_read()` is called on chat mount — it bulk-updates `read_at` on all unread messages from the *other* party. This is done as a Postgres function rather than a row-level update from the client because the RLS policy for marking-as-read is finicky (the recipient updates a row created by the sender).

## Payments (paid listings)

Free listings (`price_cents = 0`) skip Stripe entirely. For paid ones:

1. Taker submits a claim → `claims.payment_status = 'pending'`.
2. Giver hits "Accept" → web client calls `/api/stripe/create-payment` which mints a Stripe PaymentIntent and stores the ID on the claim.
3. (Future) Taker completes payment in a Stripe Element on the claim page.
4. Stripe sends `payment_intent.succeeded` to `/api/stripe/webhook` → claim's `payment_status` flips to `succeeded`.
5. Giver marks the claim complete in chat → trigger flips the book to `gone`.

The webhook uses a service-role Supabase client because it has no user session. This is the only place the service role is used from app code.

For v2, switching to **Stripe Connect** so payouts go directly to the giver's bank account instead of the platform requires changing the PaymentIntent creation to add `transfer_data.destination` and an optional `application_fee_amount`. The data model is already ready for it (`stripe_payment_intent_id` on the claim).

## File uploads

Cover photos and avatars use Supabase Storage with two buckets:

- `book-covers` — public-read, 5 MB cap, only the owner can write to a folder named with their UUID.
- `avatars` — public-read, 2 MB cap, same per-user folder rule.

Storage policies (in `0004_storage.sql`) enforce the per-user folder. There's no API in front of uploads; clients write directly via the JS SDK. This is safe because (a) only authenticated users can upload, (b) they can only upload into their own folder, and (c) we cap file size and MIME type at the bucket level.

## What's *not* here (yet)

A few things you'd want before launching widely:

- **Rate limiting** — Supabase has some built-in, but you'd want stricter limits on listing creation, message sending, and signup to prevent spam.
- **Moderation** — no flag/report flow, no admin tools, no content scanning. Easy to add: a `reports` table + a Supabase Edge Function that runs on insert.
- **Email transactional flow** — currently relies on Supabase's built-in confirmation emails. For "you have a new claim" or "your book was accepted" you'd want either Resend or Supabase Email Templates triggered by webhooks.
- **Push notifications** — requires Expo's push service plus device token registration on signin.
- **Analytics & error monitoring** — wire up PostHog and Sentry early.

## File layout reference

```
apps/web/src/
├── app/
│   ├── layout.tsx              Root layout + header
│   ├── page.tsx                Landing
│   ├── auth/                   Sign in/up/callback
│   ├── books/
│   │   ├── page.tsx            Browse (geo-search RPC)
│   │   ├── new/page.tsx        Create listing (with photo upload)
│   │   └── [id]/
│   │       ├── page.tsx        Book detail (RSC)
│   │       └── claim-button.tsx
│   ├── messages/
│   │   ├── page.tsx            Conversation list
│   │   └── [claimId]/          Per-claim chat
│   ├── profile/                Own profile + listings
│   └── api/stripe/             create-payment + webhook
├── components/
│   ├── header.tsx
│   └── sign-out-button.tsx
├── lib/supabase/
│   ├── client.ts               Browser client
│   └── server.ts               SSR client (cookie-based)
└── middleware.ts               Auth refresh + protected routes

apps/mobile/app/
├── _layout.tsx                 Stack navigator + AuthProvider
├── (tabs)/
│   ├── _layout.tsx             Bottom tabs
│   ├── index.tsx               Browse
│   ├── messages.tsx            Conversation list
│   └── profile.tsx             Profile + sign out
├── auth/
│   ├── sign-in.tsx
│   └── sign-up.tsx
├── books/
│   ├── [id].tsx                Detail + claim
│   └── new.tsx                 New listing
└── messages/[claimId].tsx      Chat thread

packages/shared/src/
├── types.ts                    Domain types + display helpers
├── schemas.ts                  Zod input validation
├── supabase.ts                 Cross-platform client factory
└── index.ts                    Barrel

packages/database/migrations/
├── 0001_init.sql               Tables, indexes, triggers
├── 0002_rls.sql                RLS policies (security spec)
├── 0003_rpc.sql                books_nearby, mark_messages_read, profile_stats
└── 0004_storage.sql            Storage buckets + policies
```

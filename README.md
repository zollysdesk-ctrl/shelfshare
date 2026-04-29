# ShelfShare

> Pass on the books, keep the space.

A peer-to-peer book giveaway app where neighbors list books they want gone — free or for a few dollars — and others can claim and pick them up nearby. Web + mobile, one backend.

## What's in this repo

```
shelfshare/
├── apps/
│   ├── web/         Next.js 14 (App Router, RSC, Tailwind)
│   └── mobile/      Expo / React Native (Expo Router)
├── packages/
│   ├── shared/      Types, Zod schemas, Supabase client factory — used by both apps
│   └── database/    Supabase migrations (schema, RLS, RPC, storage)
└── docs/            Architecture and decision notes
```

A pnpm + Turborepo monorepo. The `shared` package is the spine: any change to a Zod schema or a domain type immediately propagates to both web and mobile, so they can never drift.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Web | Next.js 14 (App Router) | Server components for SEO + fast first paint; built-in route handlers for Stripe webhooks |
| Mobile | Expo / React Native | One JS codebase for iOS + Android; Expo handles native modules (location, image picker) without ejecting |
| Backend | Supabase | Postgres + auth + storage + realtime + RLS in one product. No backend code for v1 except Stripe glue. |
| Database | Postgres + PostGIS | Geo-search ("books near me") and full-text search both live in one query |
| Payments | Stripe PaymentIntents | Only charges on accepted paid claims; webhook syncs status |
| Validation | Zod | Same schemas validate inputs on web, mobile, and (optionally) server actions |

## Setup

### 1. Install

Requires Node 20+ and pnpm 9+.

```bash
pnpm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com), create a new project.
2. In SQL Editor, run the migrations in order:
   - `packages/database/migrations/0001_init.sql`
   - `packages/database/migrations/0002_rls.sql`
   - `packages/database/migrations/0003_rpc.sql`
   - `packages/database/migrations/0004_storage.sql`
3. From Project Settings → API, copy:
   - Project URL
   - `anon` public key
   - `service_role` key (server-side only, never expose to clients)

### 3. Configure environment variables

Copy `.env.example` and fill in the keys.

For the **web app**, create `apps/web/.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

For the **mobile app**, create `apps/mobile/.env`:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 4. Run

```bash
# Web only
pnpm dev:web         # http://localhost:3000

# Mobile only
pnpm dev:mobile      # opens Expo dev menu; scan QR with Expo Go

# Both at once
pnpm dev
```

### 5. Stripe webhook (optional, paid listings only)

In a separate terminal:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Copy the webhook signing secret into `STRIPE_WEBHOOK_SECRET`.

## How it works

A user signs up → a profile row is auto-created via the `handle_new_user()` trigger. They list a book — the form snaps a coarse pickup point (~500m grid) so their home address never lands in a public table. Another user opens the browse screen, which calls the `books_nearby(lat, lng, radius)` Postgres RPC; PostGIS does the geo-filtering server-side. They claim a book, which inserts a row into `claims` and immediately fires the `sync_book_status()` trigger to mark the book as claimed (only one active claim per book is enforced by a partial unique index). The two parties now share a chat scoped to that claim row, with realtime delivered through a Supabase channel keyed on the claim ID. RLS makes sure no one else can read those messages — even if the API key leaks.

If the listing was paid, accepting the claim hits `/api/stripe/create-payment` which mints a PaymentIntent. The webhook keeps `claims.payment_status` in sync. When the giver marks the claim complete, the book's status flips to `gone` and both parties can optionally rate each other.

## Roadmap (post-v1)

- Mapbox-rendered map view on browse (markers clustered by pickup point)
- Push notifications via Expo's notification service when a claim arrives
- ISBN scanner (camera) → auto-fills title/author/cover from Google Books
- Stripe Connect for direct giver payouts (currently payments go to the platform)
- Moderation queue for reported listings/users
- Email notifications via Supabase functions

## License

MIT — see `LICENSE`.

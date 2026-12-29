# Hive Modded MC — Supabase Setup Guide

## 1. Create Supabase Project
Create a new project at [supabase.com](https://supabase.com) and enable **Email** auth with email confirmation turned on.

## 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Populate:
- `NEXT_PUBLIC_SUPABASE_URL` — Project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Publishable / anon key
- `SUPABASE_SECRET_KEY` — Service role secret key (**server only**)
- `NEXT_PUBLIC_SITE_URL` — Your domain (e.g. `https://hivemodded.ge`)

### Generate Ed25519 Keys for the Custom Launcher

```bash
openssl genpkey -algorithm ED25519 -out launcher_private.pem
openssl pkey -in launcher_private.pem -pubout -out launcher_public.pem
```

Paste their single-line `\n`-escaped contents into `LAUNCHER_SIGNING_PRIVATE_KEY` and `LAUNCHER_SIGNING_PUBLIC_KEY`. Do not commit `.pem` files (already ignored in `.gitignore`).

## 3. Run SQL Migrations (in order)
Execute inside the Supabase SQL Editor (or via `supabase db push`):

1. `supabase/migrations/20261229000001_initial_schema.sql` — 18 tables, UUID v3 helper, auto-provisioning trigger
2. `supabase/migrations/20261229000002_rls_and_atomic_rpcs.sql` — RLS policies on all 18 tables + atomic RPCs
3. `supabase/migrations/20261229000003_storage_buckets.sql` — `skins`, `capes`, `custom-capes`, `avatars`, `store-assets`
4. `supabase/migrations/20261229000004_seed_catalog.sql` — Ranks, capes, and store products (`₾1 = 100 HC`)

## 4. Security Verification Checklist
- Confirm RLS is enabled on all 18 public tables in Supabase Dashboard → Authentication → Policies.
- Confirm `wallets`, `player_ranks`, `purchases`, `transactions`, `punishments`, and `audit_logs` have **zero** direct client `INSERT`/`UPDATE`/`DELETE` policies.
- Confirm `SUPABASE_SECRET_KEY` never appears in any file with `"use client"`.
- Confirm real-money payment processing remains disabled in `process_store_purchase` until your TBC/BOG/Stripe webhook is integrated.

## 5. Run Locally

```bash
npm install
npm test
npm run typecheck
npm run build
```

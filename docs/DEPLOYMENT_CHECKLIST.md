# Phase 8 — Security Testing & Production Deployment Checklist

## 1. Multi-Tenant & RLS Verification (Run After Connecting Supabase)
- [ ] Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md): all 9 migrations, in order, on a dedicated project.
- [ ] Run Supabase Advisors (`get_advisors` / `supabase db advisors`) and verify zero critical warnings.
- [ ] Verify Tenant A (`masjid_id = A`) **cannot** `SELECT`, `INSERT`, `UPDATE`, or `DELETE` any row belonging to Tenant B (`masjid_id = B`) on:
  - `households`, `household_members`, `digital_ids`
  - `donations`, `contributions`, `expenses`, `salaries`, `receipts`
  - `welfare_applications`, `scholarship_applications`, `marriage_applications`
- [ ] Verify a user with `jamaat_member` role can view only their own household/profile and **cannot** read `finance` or `welfare` tables.
- [ ] Verify a `platform_super_admin` cannot read private Masjid financial/household tables without an active, time-boxed row in `support_access_grants`.

## 2. Environment Variables (Vercel + Supabase)
Set in Vercel Project Settings (Production & Preview):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_APP_URL`
- Do not set `ALLOW_DEMO_MODE`.

## 3. Auth & Backups
- [ ] Enable Phone Auth + SMS provider (Twilio / Vonage / MessageBird) in Supabase Auth.
- [ ] Set the SMS code expiry to 300 seconds.
- [ ] Remove every test phone number from Supabase Auth.
- [ ] Enable daily automated PostgreSQL backups / Point-in-Time Recovery (PITR) on Supabase.
- [ ] Test backup restoration on a staging branch before onboarding live Masjids.

## 4. Mobile App Release (Capacitor)
- [ ] Set `CAPACITOR_SERVER_URL=https://your-production-domain/mobile`
- [ ] Follow [MOBILE_CAPACITOR.md](MOBILE_CAPACITOR.md) to build Android AAB (Play Store) and iOS archive (TestFlight).

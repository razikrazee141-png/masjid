# NextGen Masjid Management Platform

A production-oriented, multi-tenant Masjid & Jamaat Management Platform built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + RLS + Phone + Password Auth)**, and prepared for **Capacitor** Android & iOS mobile packaging.

> **Core Principle:** One application → Multiple Masjids → Separate data → Role-based access → Connected mobile application.

---

## Current Status

All dashboard modules and the Jamaat app read and save through Supabase when its keys are set. Without them the app runs on sample data.

### Implemented
- **Multi-Tenant PostgreSQL Schema & Strict RLS** (`supabase/migrations/`)
  - `profiles` (separated from `auth.users` so non-login Jamaat members can exist without duplicating profiles)
  - `platform_admins` (server-side authorization table, never `user_metadata`)
  - `masjids`, `masjid_settings`, `subscription_plans`, `subscriptions`
  - `roles`, `permissions`, `role_permissions`, `user_masjid_roles` (with per-user `custom_grant_permissions` & `custom_deny_permissions`)
  - `committee_invitations` (accepted when the invited person signs in with an issued login)
  - `support_access_grants` (explicit, time-boxed, masjid-approved platform support access)
  - `audit_logs` (append-only)
  - Non-exposed `private` schema helper functions and atomic `trg_after_masjid_insert` onboarding trigger
- **Supabase SSR Auth & Session Proxy** (`src/proxy.ts`, `src/lib/supabase/`)
- **Phone and Password Login** (`/login`)
- **Multi-Step Masjid Super Admin Onboarding Wizard** (`/onboarding`)
- **Masjid Admin Dashboard Shell** (`/dashboard`) with 14-module sidebar, header, and honest Phase 1 status view (no fake production metrics)
- **Platform Super Admin Console** (`/platform`) with strict tenant privacy guarantees

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Connect Supabase (optional for a local preview)
Follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md). Skip it to run on sample data and sign in without a password.

### 3. Run Development Server
```bash
npm run dev
```

---

## Scripts
- `npm run dev` — Start local dev server
- `npm run typecheck` — Run TypeScript strict type checking
- `npm run build` — Run production Next.js build
- `npm run start` — Serve production build

---

## Documentation
- [Connect Supabase](docs/SUPABASE_SETUP.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Migration Log](docs/MIGRATIONS.md)

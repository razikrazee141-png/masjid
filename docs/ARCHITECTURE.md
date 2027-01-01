# Architecture Overview — NextGen Masjid Platform

## Multi-Tenant Isolation Model
Every Masjid is a tenant identified by `masjids.id` (`uuid`) and a unique human-readable `masjid_code` (e.g., `JUM-THI-4821`).

- Every tenant-specific table carries `masjid_id uuid NOT NULL REFERENCES public.masjids(id) ON DELETE CASCADE` with an index.
- All authorization is enforced inside PostgreSQL using Row Level Security (RLS), **never** relying on frontend filtering alone.
- Internal RLS helpers live in the non-exposed `private` schema (`private.is_platform_admin()`, `private.is_masjid_member()`, `private.is_masjid_super_admin()`, `private.has_masjid_permission()`, `private.has_support_access()`).
- Zero `SECURITY DEFINER` functions are exposed in `public`.
- `raw_user_meta_data` / `user_metadata` is never used for authorization decisions.

## Role-Based Access Control (RBAC)
10 built-in roles are supported:
1. Platform Super Admin (`platform_admins` table)
2. Masjid Super Admin
3. Masjid President / Mutawalli
4. Secretary
5. Treasurer
6. Imam
7. Sadar Muallim
8. Education Coordinator
9. Welfare Coordinator
10. Committee Member
11. Jamaat Member

Permissions can be customized per member via `custom_grant_permissions` and `custom_deny_permissions` on `user_masjid_roles`.

## Atomic Onboarding Flow
1. User signs in at `/login` with the mobile number and first password the platform admin issued, then chooses their own.
2. User inserts a new `masjids` row (`status = 'pending'`, `created_by = auth.uid()`).
3. `private.handle_new_masjid()` trigger atomically provisions:
   - `masjid_settings` default row
   - 30-day `free_trial` row in `subscriptions`
   - `user_masjid_roles` assigning the creator as `masjid_super_admin`
   - `audit_logs` record (`masjid.created`)
4. `private.role_access()` keeps everyone out, the creator included, until a platform admin sets the status to `active` (`archived` means declined). `private.start_trial()` restarts the 30-day trial at the first approval.

## Platform Console
- `/platform` reads masjids, subscriptions and payments, plus office holders' names and numbers through `private.platform_people()`. It never reads a masjid's families, money or welfare records.
- `public.request_password()` is the one `SECURITY DEFINER` function in `public`: it runs before sign-in, always answers the same, and keeps one row per account.

## Connected Mobile App Strategy (Phase 6)
- The Next.js backend hosts Server Actions and authenticated API routes backed by Supabase.
- Capacitor (`org.nextgen.masjid`) wraps the responsive mobile-first web experience for Android and iOS without duplicating business logic or creating a separate database.

## Data layer

Pages and Server Actions read through `src/lib/data/*`. Each function uses Supabase when `isSupabaseConfigured()` is true and the in-memory sample stores in `src/lib/demo/*` otherwise. Row Level Security remains the real access check.

# Database Migration Log

| Order | File | Phase | Purpose |
|---|---|---|---|
| 1 | `supabase/migrations/20261228000001_phase1_foundation.sql` | Phase 1 | Creates `private` schema, enums, core multi-tenant tables (`profiles`, `platform_admins`, `subscription_plans`, `masjids`, `masjid_settings`, `subscriptions`, `roles`, `permissions`, `role_permissions`, `user_masjid_roles`, `committee_invitations`, `support_access_grants`, `audit_logs`), private RLS helper functions, atomic onboarding trigger, indexes, and strict RLS policies. |
| 2 | `supabase/migrations/20261228000002_phase1_seed_rbac.sql` | Phase 1 | Idempotently seeds default subscription plans (`free_trial`, `community`, `enterprise`), 15 granular permission codes, 9 system Masjid roles, and default role-to-permission mappings. |
| 3 | `supabase/migrations/20261228000003_phase2_user_management.sql` | Phase 2 | Creates `households`, `household_members`, `committee_members`, and `digital_ids` tables with strict RLS policies, `masjid_id` isolation, and indexes. |
| 4 | `supabase/migrations/20261228000004_phase3_core_management.sql` | Phase 3 | Creates `prayer_timings`, `events`, `announcements`, `committee_meetings`, and `tasks` tables with strict RLS policies and indexes. |
| 5 | `supabase/migrations/20261228000005_phase4_finance.sql` | Phase 4 | Creates `donations`, `contributions`, `expenses`, `salaries`, and `receipts` tables protected by strict `finance.access` RLS. |
| 6 | `supabase/migrations/20261228000006_phase5_community_services.sql` | Phase 5 | Creates `scholarship_applications`, `welfare_applications` (restricted by `welfare.view_sensitive`), `marriage_applications`, `employment_records`, `properties`, and `maintenance_requests` with strict RLS. |
| 7 | `supabase/migrations/20261229000001_funds_and_reminders.sql` | Phase 4 | Adds `funds`, links donations and dues to them, and tracks payment reminders. |
| 8 | `supabase/migrations/20261230000001_backend_integration.sql` | Integration | Connects the app: tightens role, approval and family-privacy rules, links people to their masjid by confirmed phone number, and numbers households, members, ID cards and receipts in the database. |
| 9 | `supabase/migrations/20261231000001_access_ends.sql` | Access | Ends access when a committee term is over, a member is removed or a masjid is suspended, and adds remove, restore and term changes for committee members. |
| 10 | `supabase/migrations/20261231000002_password_logins.sql` | Access | Replaces texted codes with passwords: the masjid office or platform admin issues each login, and only issued logins link to a role or family. |
| 11 | `supabase/migrations/20270101000001_madrasa_results.sql` | Madrasa | Adds the Sadar Muallim role and `madrasa_results`: changed only by the Imam or Sadar Muallim, and seen by families for their own children. |
| 12 | `supabase/migrations/20270102000001_platform_console.sql` | Platform | For `/platform`: `subscription_payments` taken by hand, subscription changes, "forgot password" requests, and a searchable, paged list of masjids. Keeps a new registration closed until it is approved. Removes the `enterprise` plan seeded by migration 2. |

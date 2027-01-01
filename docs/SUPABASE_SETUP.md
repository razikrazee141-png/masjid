# Connect Supabase

Without these steps the app runs in **local preview**: sample data, sign-in without a password, nothing saved.

## 1. Create a project
Create a new, empty project at [supabase.com](https://supabase.com/dashboard). Don't reuse one that holds other data.

## 2. Create the tables
In **SQL Editor**, paste all of `supabase/setup-all.sql` and press **Run**, once. If anything fails, nothing is changed.

That file is these migrations joined in order. Rebuild it if you change one:

1. `20261228000001_phase1_foundation.sql`
2. `20261228000002_phase1_seed_rbac.sql`
3. `20261228000003_phase2_user_management.sql`
4. `20261228000004_phase3_core_management.sql`
5. `20261228000005_phase4_finance.sql`
6. `20261228000006_phase5_community_services.sql`
7. `20261229000001_funds_and_reminders.sql`
8. `20261230000001_backend_integration.sql`
9. `20261231000001_access_ends.sql`
10. `20261231000002_password_logins.sql`
11. `20270101000001_madrasa_results.sql`
12. `20270102000001_platform_console.sql`

On a project that already has the earlier ones, run only the new files.

## 3. Turn on phone sign-in
Open **Authentication > Sign In / Providers > Phone** and enable it. People sign in with their mobile number and a password. No SMS is sent, but Supabase still asks for a provider: choose any and enter placeholder details.

- Leave **Enable phone confirmations** on. It stops strangers from creating accounts for numbers they don't own.
- Leave **Test Phone Numbers and OTPs** empty. Anyone who knows a test code can sign in as that person.

## 4. Add the keys
Copy `.env.example` to `.env.local` and fill in the first two values from the project's **Connect** dialog:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Use the publishable key (`sb_publishable_...`). The app does not need the secret key. Restart `npm run dev` afterwards. On a host such as Vercel, set both values before building.

## 5. Make yourself the platform admin
Run this in the SQL Editor with your own number, country code first, and a first password of at least 8 characters:

```sql
select private.set_platform_admin('919876543210', 'a-first-password');
```

Sign in at `/login`. The app asks you to choose your own password. If you are ever locked out, run it again. Open `/platform` to create logins, approve masjids and record payments.

## 6. Register the masjid
1. At `/platform`, create a login for the masjid's main admin and give them the first password.
2. They sign in at `/login`, choose their own password and send the registration form.
3. You approve or decline it at `/platform`, under **Waiting for approval**. Until then it is not counted as registered and nobody can open it, the admin included. The 30-day free trial starts when you approve.
4. The admin adds families and committee members, then presses **Create login** for each person: on the Committee page, or on the family's page.
5. The admin hands over the first password, which is shown once. Committee members reach the dashboard; families reach `/mobile`.

## Forgotten passwords
**New password** in the same places replaces the old one and signs the person out everywhere.

- Nobody can reset someone whose role they may not assign. A secretary cannot reset the treasurer.
- Someone with a login from another masjid, or who registered a masjid, can only be reset at `/platform`.

**Forgot password?** on the sign-in page puts a request at the top of `/platform`. Send the new password only to the number shown there.

## Subscriptions
There is no payment gateway. When a masjid pays you, open it at `/platform` and press **Record a payment**.

- Time that is left is kept: a year paid early starts when the current period ends.
- The newest payment can be cancelled. The end date goes back to what it was.
- The masjid's admin sees a notice from 14 days before the end.
- Nothing closes by itself when a subscription ends. Press **Suspend** to stop a masjid.
- Plan limits on households and committee members are not enforced.

## Good to know
- Only the Imam and the Sadar Muallim can add or change madrasa results. The super admin cannot.
- Sample data is not copied to Supabase. Every masjid starts empty, with five default funds.
- Prayer times stay hidden from members until the masjid saves its own.
- A committee invitation lasts 60 days.
- Someone who belongs to several masjids sees only the first. There is no switcher yet.
- A production build without Supabase keys refuses sign-in. To host the sample-data preview on purpose, set `ALLOW_DEMO_MODE=true`. Anyone can then sign in as any sample account.
- Access stops the day after a committee term ends, when someone is removed, or while a masjid is suspended. Before approval only the admin who registered the masjid can sign in to it.

# Connect Supabase

Without these steps the app runs in **local preview**: sample data, sign-in without a code, nothing saved.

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

## 3. Turn on phone sign-in
Open **Authentication > Sign In / Providers > Phone** and enable it. Supabase supports Twilio, MessageBird, Vonage and TextLocal for sending the codes.

To try the app before paying for SMS, use **Test Phone Numbers and OTPs** on the same page:

- Write numbers with the country code and no `+`, for example `919876543210=246810`. Separate several with commas.
- Set **Test OTPs Valid Until**.
- A provider must still be selected, but placeholder details work for test numbers.
- Remove test numbers before going live. Anyone who knows one can sign in as that person.

## 4. Add the keys
Copy `.env.example` to `.env.local` and fill in the first two values from the project's **Connect** dialog:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Use the publishable key (`sb_publishable_...`). The app does not need the secret key. Restart `npm run dev` afterwards. On a host such as Vercel, set both values before building.

## 5. Make yourself the platform admin
Sign in once at `/login`. Then run this in the SQL Editor with your own number, country code first and no `+`:

```sql
insert into public.platform_admins (auth_user_id)
select id from auth.users where phone = '919876543210';
```

It should report one row. Open `/platform` to approve masjids.

## 6. Register the masjid
1. The masjid's main admin signs in at `/login` and completes onboarding.
2. You approve it at `/platform`.
3. The admin adds families and committee members with their mobile numbers.
4. Each person signs in with that number. Committee members reach the dashboard; families reach `/mobile`. The app does not send them a message, so tell them.

## Good to know
- Sample data is not copied to Supabase. Every masjid starts empty, with five default funds.
- Prayer times stay hidden from members until the masjid saves its own.
- A committee invitation lasts 60 days.
- Someone who belongs to several masjids sees only the first. There is no switcher yet.
- A production build without Supabase keys refuses sign-in. To host the sample-data preview on purpose, set `ALLOW_DEMO_MODE=true`. Anyone can then sign in as any sample account.
- Access stops the day after a committee term ends, when someone is removed, or while a masjid is suspended. Before approval only the admin who registered the masjid can sign in to it.

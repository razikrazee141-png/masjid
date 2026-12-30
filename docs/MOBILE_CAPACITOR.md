# Mobile Packaging Guide (Capacitor — Android & iOS)

Application ID: `org.nextgen.masjid`

Because NextGen Masjid uses Next.js 16 Server Actions, HTTP-only cookies, and dynamic App Router routes, Capacitor wraps the **hosted Next.js deployment** (`CAPACITOR_SERVER_URL`) rather than breaking SSR with a static export.

## Setup Commands (when ready to build native apps)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npm install @capacitor/push-notifications @capacitor/splash-screen @capacitor/camera
npx cap add android
npx cap add ios
```

## Sync & Build
1. Set `CAPACITOR_SERVER_URL=https://your-domain.vercel.app/mobile`
2. Run `npx cap sync`
3. Android APK / Play Store AAB: `npx cap open android` (Build → Generate Signed Bundle/APK)
4. iOS TestFlight / App Store: `npx cap open ios` (Archive & Upload via Xcode on macOS)

## Mobile Routes
- `/mobile` — Home
- `/mobile/prayer` — Daily Prayer, Jumu'ah & Ramadan timings
- `/mobile/announcements` — Notices & Events
- `/mobile/family` — Own Household Profile & QR Digital Jamaat ID
- `/mobile/profile` — Language, Receipts & Account Settings

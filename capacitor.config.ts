// Capacitor configuration for Android & iOS wrapping the hosted Next.js app.
// Keeping `server.url` preserves Server Actions, cookies, and dynamic API routes.
const config = {
  appId: "org.nextgen.masjid",
  appName: "NextGen Masjid",
  webDir: "public",
  server: {
    url: process.env.CAPACITOR_SERVER_URL ?? "http://localhost:3000/mobile",
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#005f5a",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;

"use client";

import "./globals.css";
import ErrorPage from "./error";

/** Replaces the root layout when that itself fails, so it brings its own html and body. */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <title>NextGen Masjid</title>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}

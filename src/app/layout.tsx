import type { Metadata } from "next";
import { Marcellus, Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-public-sans",
  display: "swap",
});

const marcellus = Marcellus({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-marcellus",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NextGen Masjid",
  description:
    "Masjid and Jamaat administration: households, monthly fund, prayer times, committee and community services.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${publicSans.variable} ${marcellus.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

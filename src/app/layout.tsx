import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Skills for Tomorrow | Vocational Training",
    template: "%s | Skills for Tomorrow",
  },
  description:
    "Connecting schools and students to practical vocational training opportunities, one cohort at a time.",
  applicationName: "Vocational Training Platform",
  metadataBase: new URL("https://example.org"),
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

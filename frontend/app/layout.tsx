import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AUDIRE · School to home, in every language",
  description:
    "A voice-first school communication platform. Phase 2 interface demonstration.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

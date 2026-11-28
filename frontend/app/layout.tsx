import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AUDIRE · School to home, in every language",
  description:
    "Voice-first school notices, reviewed multilingual announcements and explicit parent acknowledgements. A safe interactive demonstration.",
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

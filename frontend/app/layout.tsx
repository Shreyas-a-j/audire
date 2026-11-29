import type { Metadata } from "next";
import "./globals.css";
import { PREVIEW_MODE } from "../lib/preview/config";
import { PreviewBanner } from "../components/preview-banner";

export const metadata: Metadata = {
  robots: PREVIEW_MODE ? { index: false, follow: false } : undefined,
  title: "AUDIRE · School to home, in every language",
  description:
    "Voice-first school notices, reviewed multilingual announcements and explicit parent acknowledgements. A safe interactive demonstration.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{PREVIEW_MODE && <PreviewBanner />}{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "One Hub · UZ Innovation Hub",
    template: "%s · One Hub",
  },
  description:
    "One Hub is the University of Zimbabwe Innovation Hub platform: room booking, equipment tracking, reception, events and the student showcase.",
  applicationName: "One Hub",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B6E4F",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./duet.css";

export const metadata: Metadata = {
  title: "Duet · Share a song",
  description: "Share one song link and let friends choose where to listen.",
  appleWebApp: { capable: true, title: "Duet", statusBarStyle: "default" },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#161616" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

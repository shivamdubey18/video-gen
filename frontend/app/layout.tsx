import type { Metadata } from "next";
import "./globals.css";
import { THEME_INIT_SCRIPT } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "PropReel – Real-estate video ads",
  description: "Turn project details and photos into 60-second ad videos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The init script sets the "dark" class before React hydrates, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

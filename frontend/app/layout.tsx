import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PropReel – Real-estate video ads",
  description: "Turn project details and photos into 60-second ad videos.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

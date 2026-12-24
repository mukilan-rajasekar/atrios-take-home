import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Before you take the call",
  description: "Say yes, not now, or not for me before the call instead of during it.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

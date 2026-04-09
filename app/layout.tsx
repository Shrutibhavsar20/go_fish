import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Go Fish Live",
  description: "Real-time multiplayer Go Fish built with Next.js and Socket.IO",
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

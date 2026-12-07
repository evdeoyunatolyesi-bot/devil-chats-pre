import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "DEVIL CHATS — Meet strangers. Keep it real.", description: "An anonymous place for real conversations." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }

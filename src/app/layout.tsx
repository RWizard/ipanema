import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const onest = localFont({ src: "./fonts/onest.woff2", weight: "100 900", variable: "--font-onest" });

export const metadata: Metadata = { title: { default: "Ipanema", template: "%s — Ipanema" }, description: "Онлайн-запись по ссылке" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ru" className={onest.variable}><body>{children}</body></html>;
}

import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Prompt } from "next/font/google";
import { FavoritesProvider } from "@/components/favorites/FavoritesProvider";
import { ChunkRecoveryGuard } from "@/components/system/ChunkRecoveryGuard";
import { FloatingNav } from "@/components/ui/FloatingNav";
import "./globals.css";

const prompt = Prompt({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-prompt",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://bemem.app"),
  title: "BEMEM — แผนที่คอนเสิร์ตทั่วไทย",
  description:
    "BEMEM (bemem.app) แผนที่คอนเสิร์ตทั่วประเทศไทย รวมตารางทัวร์ศิลปิน อีเวนต์ดนตรีสด และรีวิวหลังเวทีแบบเรียลไทม์",
  openGraph: {
    title: "BEMEM — แผนที่คอนเสิร์ตทั่วไทย",
    description:
      "แผนที่คอนเสิร์ตทั่วประเทศไทย รวมตารางทัวร์ศิลปิน อีเวนต์ดนตรีสด และรีวิวหลังเวที",
    url: "https://bemem.app",
    siteName: "BEMEM",
    type: "website",
    locale: "th_TH",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${prompt.variable} dark`}>
      <body className="min-h-screen overflow-x-hidden bg-[#09090B] font-sans text-zinc-100 antialiased">
        <ChunkRecoveryGuard />
        <FavoritesProvider>
          <Suspense fallback={<div className="h-14" />}>
            <FloatingNav />
          </Suspense>
          <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-4 sm:px-6 md:pb-16 md:pl-24 md:pr-8 md:pt-5">
            {children}

            <footer className="mt-12 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-zinc-500">
              <span>BEMEM • bemem.app — Live Music Radar Thailand</span>
              <Link
                href="/admin/upload"
                className="transition-colors hover:text-zinc-200 hover:underline"
              >
                เข้าสู่ระบบแอดมิน
              </Link>
            </footer>
          </main>
        </FavoritesProvider>
      </body>
    </html>
  );
}

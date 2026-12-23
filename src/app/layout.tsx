import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SwrProvider } from "@/components/providers/swr-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/providers/toast-provider";
import { PwaRegister } from "@/components/pwa-register";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "GELIS — Perpustakaan Digital SMA NEGERI 1 SUMBERASIH",
    template: "%s | GELIS SMA NEGERI 1 SUMBERASIH",
  },
  description:
    "Gerakan Literasi Sekolah (GELIS) SMA Negeri 1 Sumberasih: katalog e-book, pembaca PDF, progres baca siswa, dan jurnal literasi.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/icons/icon-192.webp", type: "image/webp", sizes: "192x192" },
    ],
    apple: "/icons/icon-192.webp",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link
          rel="preconnect"
          href="https://static-sc.cloudapp.web.id"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://static-sc.cloudapp.web.id" />
        <link
          rel="preconnect"
          href="https://drive.google.com"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://drive.google.com" />
      </head>
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <ThemeProvider>
          <SwrProvider>
            <ToastProvider>
              <PwaRegister />
              <Navbar />
              <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-20 sm:px-6 md:pb-6">
                {children}
              </main>
              <Footer />
              <MobileBottomNav />
            </ToastProvider>
          </SwrProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

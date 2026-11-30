import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { MaintenanceGuard } from "@/components/common/MaintenanceGuard";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "sisa.in — Smart Daily Expense Tracker",
  description: "Aplikasi pencatatan transaksi & pengelola gaji harian cerdas dengan otomasi tagihan bulanan untuk pekerja 9-to-5.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/sisa_in_lew_logo.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/sisa_in_lew_logo.png",
    apple: "/sisa_in_lew_logo.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "sisa.in",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAFBFD",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body
        className={`${plusJakartaSans.variable} ${geistSans.variable} ${geistMono.variable} font-sans antialiased bg-slate-100 selection:bg-[#7e7ef1] selection:text-white`}
      >
        <ServiceWorkerRegister />
        <MaintenanceGuard>{children}</MaintenanceGuard>
      </body>
    </html>
  );
}

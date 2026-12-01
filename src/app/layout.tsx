import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Footer from "@/components/Footer";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PrinkxKit | Precision Tools & Browser Workstation",
  description:
    "Fast, private, browser-based tools for PDFs, images, QR codes, and daily text workflows with automatic light and dark theme.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.className} flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100`}
      >
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
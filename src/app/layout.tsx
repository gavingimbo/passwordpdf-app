import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { Inter } from "next/font/google";
import { cn } from "@/lib/utils";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "PasswordPDF",
  description: "Protect multiple PDFs with one password and a downloadable ZIP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("h-full antialiased", "font-sans", inter.variable)}>
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <div className="relative min-h-screen overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(20,184,166,0.22),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(14,116,144,0.16),transparent_32%),linear-gradient(180deg,#f8fafc_0%,#eef6f7_100%)]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[linear-gradient(135deg,rgba(255,255,255,0.9),rgba(240,253,250,0.35))]" />
          <main className="relative z-10">{children}</main>
        </div>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}

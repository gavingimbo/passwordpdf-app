import { Inter } from "next/font/google";
import type { Metadata } from "next";
import { Toaster } from "sonner";
import { cn } from "@/lib/utils";
import "./globals.css";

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
    <html
      lang="en"
      className={cn("h-full antialiased", "font-sans", inter.variable)}
    >
      <body className="min-h-full bg-background text-foreground">
        <div className="min-h-screen bg-[radial-gradient(circle_at_top,theme(colors.muted.DEFAULT/.45),transparent_40%)]">
          <main>{children}</main>
        </div>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}

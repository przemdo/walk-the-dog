import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";

import { APP_NAME } from "@/components/app-title";
import { cn } from "@/lib/utils";

import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Organise the family's dog walks.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}

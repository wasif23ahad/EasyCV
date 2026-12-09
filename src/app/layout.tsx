import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/components/cv/cv-fonts";
import { Toaster } from "@/components/ui/sonner";
import { DraftNavigationGuard } from "@/lib/editor/use-draft-navigation";
import "./globals.css";
export const dynamic = "force-dynamic";

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL ??
  process.env.BETTER_AUTH_URL ??
  "https://easycv.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "EasyCV — Professional CV Builder for Bangladesh & Beyond",
    template: "%s | EasyCV",
  },
  description:
    "Build an ATS-friendly resume or academic CV in minutes. Keep one Master CV, tailor clean versions for every role, and export exact PDFs across 24 international templates.",
  keywords: [
    "ATS resume builder",
    "free resume templates",
    "international CV templates",
    "academic CV builder",
    "software engineer resume template",
    "two column ATS resume",
    "one page resume builder",
    "PDF resume maker",
    "Master CV",
    "Bangladesh CV builder",
    "Canada resume template",
    "Ireland CV template",
    "Australia resume template",
    "remote job resume",
  ],
  openGraph: {
    type: "website",
    siteName: "EasyCV",
    title: "EasyCV — Professional CV Builder for Bangladesh & Beyond",
    description:
      "Write your career history once, tailor clean versions for every role, and export exact PDFs across 24 international ATS templates.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "EasyCV — Professional CV Builder for Bangladesh & Beyond",
    description:
      "24 international ATS-ready templates, universal text alignment, and exact PDF export — no signup required to try.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <DraftNavigationGuard />
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/components/cv/cv-fonts";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "EasyCV — Master CV Builder with MCP",
  description:
    "One Master CV as your single source of truth, clean templates, deterministic ATS checks, and an MCP server for your own AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}

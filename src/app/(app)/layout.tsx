import type { ReactNode } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type AuthSession } from "@/lib/auth";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default async function AppLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  let currentSession: AuthSession | null = null;
  try {
    currentSession = await auth.api.getSession({
      headers: await headers(),
    });
  } catch {
    currentSession = null;
  }

  if (!currentSession) {
    redirect("/sign-in");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="text-lg font-semibold tracking-tight"
            >
              EasyCV
            </Link>
            <nav className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link
                href="/dashboard"
                className="transition-colors hover:text-foreground"
              >
                Dashboard
              </Link>
              <Link
                href="/master-cv"
                className="transition-colors hover:text-foreground"
              >
                Master CV
              </Link>
              <Link
                href="/cover-letters"
                className="transition-colors hover:text-foreground"
              >
                Cover Letters
              </Link>
              <Link
                href="/jobs"
                className="transition-colors hover:text-foreground"
              >
                Jobs
              </Link>
              <Link
                href="/import"
                className="transition-colors hover:text-foreground"
              >
                Import
              </Link>
              <Link
                href="/settings/mcp"
                className="transition-colors hover:text-foreground"
              >
                MCP &amp; Tokens
              </Link>
              <Link
                href="/settings/account"
                className="transition-colors hover:text-foreground"
              >
                Account
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {currentSession.user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
        {children}
      </main>
    </div>
  );
}

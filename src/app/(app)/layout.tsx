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
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/dashboard" className="text-lg font-semibold tracking-tight">
            EasyCV
          </Link>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              {currentSession.user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
        {children}
      </main>
    </div>
  );
}

import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { auth, type AuthSession } from "@/lib/auth";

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
    <AppShell
      user={{
        name: currentSession.user.name,
        email: currentSession.user.email,
      }}
    >
      {children}
    </AppShell>
  );
}

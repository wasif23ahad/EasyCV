import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ProfileWizard } from "@/components/onboarding/profile-wizard";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { auth, type AuthSession } from "@/lib/auth";
import { getMasterCvSnapshot } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function GuidedOnboardingPage() {
  let session: AuthSession | null = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch {
    session = null;
  }

  if (!session) {
    redirect("/sign-in");
  }

  let hasMasterCv = false;
  try {
    const master = await getMasterCvSnapshot(session.user.id);
    hasMasterCv = Boolean(
      master.id &&
        (master.document.basics.fullName.trim().length > 0 ||
          master.document.sections.length > 0),
    );
  } catch {
    hasMasterCv = false;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight"
          >
            <EasyCvBrandMark className="size-8 rounded-lg" />
            <span>EasyCV</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="rounded-xl" asChild>
              <Link href="/dashboard">Skip to dashboard</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <ProfileWizard
          isAuthenticated
          hasMasterCv={hasMasterCv}
          userHints={{
            fullName: session.user.name,
            email: session.user.email,
          }}
        />
      </main>
    </div>
  );
}

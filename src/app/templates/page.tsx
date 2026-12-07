import Link from "next/link";
import { headers } from "next/headers";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { TemplateGalleryClient } from "@/components/templates/template-gallery-client";
import { Button } from "@/components/ui/button";
import { auth, type AuthSession } from "@/lib/auth";
import { getMasterCvSnapshot } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function PublicTemplatesPage() {
  let session: AuthSession | null = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch {
    session = null;
  }

  let hasMasterCv = false;
  if (session?.user.id) {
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
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight"
            >
              <EasyCvBrandMark className="size-8 rounded-lg" />
              <span>EasyCV</span>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              <Button
                variant="secondary"
                size="sm"
                className="rounded-xl text-xs font-semibold"
                asChild
              >
                <Link href="/templates">Templates</Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl text-xs"
                asChild
              >
                <Link href="/onboarding">Guided Setup</Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl text-xs"
                asChild
              >
                <Link href="/try">Try Editor</Link>
              </Button>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {session ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  asChild
                >
                  <Link href="/master-cv">Master CV</Link>
                </Button>
                <Button size="sm" className="rounded-xl" asChild>
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-xl"
                  asChild
                >
                  <Link href="/sign-in">Sign in</Link>
                </Button>
                <Button size="sm" className="rounded-xl" asChild>
                  <Link href="/sign-up">Create account</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <TemplateGalleryClient
          isAuthenticated={Boolean(session)}
          hasMasterCv={hasMasterCv}
        />
      </main>
    </div>
  );
}

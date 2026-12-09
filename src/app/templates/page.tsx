import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { TemplateGalleryClient } from "@/components/templates/template-gallery-client";
import { Button } from "@/components/ui/button";
import { auth, type AuthSession } from "@/lib/auth";
import { listTemplates } from "@/lib/cv/templates";
import { getMasterCvSnapshot } from "@/lib/mcp/queries";
import { getApplicationMarket } from "@/lib/cv/markets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Professional CV Templates — Bangladesh, USA, Canada, Ireland & Australia",
  description:
    "Compare 24 original CV templates for Bangladesh, USA, Canada, Ireland, Australia and remote jobs. See complete one-page examples and try the editor for free.",
  openGraph: {
    title: "24 Professional Resume Templates | EasyCV",
    description:
      "Find your format for Bangladesh and international applications. Compare full-page CV examples and regional paper sizes.",
    url: "/templates",
  },
};

export default async function PublicTemplatesPage({ searchParams }: { searchParams: Promise<{ market?: string }> }) {
  const market = getApplicationMarket((await searchParams).market);
  const templates = listTemplates();
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "EasyCV ATS Resume & Academic CV Templates",
    description:
      "24 professional CV templates for Bangladesh, USA, Canada, Ireland, Australia, remote work and academic applications.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: templates.length,
      itemListElement: templates.map((preset, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: preset.name,
        description: preset.summary,
      })),
    },
  };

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
      <script
        nonce={(await headers()).get("x-nonce") ?? undefined}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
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
          initialMarketId={market?.id}
        />
      </main>
    </div>
  );
}

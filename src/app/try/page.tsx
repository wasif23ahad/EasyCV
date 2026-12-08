import type { Metadata } from "next";
import Link from "next/link";
import { CvThreePaneEditor } from "@/components/editor/cv-three-pane-editor";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTemplateById } from "@/lib/cv/templates";
import { getMarketStyleOverrides } from "@/lib/cv/markets";

export const metadata: Metadata = {
  title: "Try Free ATS Resume Editor — No Signup Required",
  description:
    "Edit a complete ATS-friendly resume live, switch across 24 international templates, control text alignment, and check your real-time ATS readiness score without creating an account.",
  openGraph: {
    title: "Try Free ATS Resume Editor | EasyCV",
    description:
      "Build and customize an ATS-ready resume in your browser with live PDF-matched preview and instant ATS readiness checks.",
    url: "/try",
  },
};

export default async function TryEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; market?: string }>;
}) {
  const params = await searchParams;
  const requestedTemplate = params.template
    ? getTemplateById(params.template)
    : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border/70 bg-white/85 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight"
            >
              <EasyCvBrandMark className="size-8 rounded-lg" />
              <span>EasyCV</span>
            </Link>
            <Badge variant="secondary" className="rounded-full text-xs">
              Guest Mode
            </Badge>
            <nav className="hidden items-center gap-1 md:flex">
              <Button
                size="sm"
                variant="ghost"
                className="h-8 rounded-xl text-xs"
                asChild
              >
                <Link href="/templates">Templates</Link>
              </Button>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" className="rounded-xl" asChild>
              <Link href="/sign-in?from=guest">Sign in</Link>
            </Button>
            <Button size="sm" className="rounded-xl" asChild>
              <Link href="/sign-up?from=guest">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-5">
        <CvThreePaneEditor
          mode="guest"
          initialTemplateId={requestedTemplate?.id}
          overrideTemplateId={requestedTemplate?.id}
          initialStyleOverrides={getMarketStyleOverrides(params.market)}
          overrideStyleOverrides={getMarketStyleOverrides(params.market)}
        />
      </main>
    </div>
  );
}

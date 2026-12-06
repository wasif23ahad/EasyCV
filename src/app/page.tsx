import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            EasyCV
          </Link>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/sign-up">Create account</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-10 px-6 py-16">
        <section className="max-w-2xl space-y-4">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            One Master CV. Tailored versions without fabrication.
          </h1>
          <p className="text-lg text-muted-foreground">
            Build your Master CV once, keep every tailored version traceable to
            source entries, export pixel-matched PDFs, and connect your own AI
            through EasyCV&apos;s MCP server.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button size="lg" asChild>
              <Link href="/try">Try editor without signing up</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/sign-up">Get started</Link>
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <Link href="/dashboard">Open dashboard</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Master CV Truth</CardTitle>
              <CardDescription>
                Every tailored entry keeps its sourceEntryId link for diffs and
                deterministic verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Zero built-in LLM keys or opaque rewrites.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Preview = PDF</CardTitle>
              <CardDescription>
                Shared HTML/CSS components power both the live preview and
                headless Chromium PDF export.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Self-hosted open-license fonts with clean ATS reading order.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bring Your Own AI</CardTitle>
              <CardDescription>
                Scoped bearer tokens connect any MCP client to score, validate,
                and save tailored CV versions.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Every tool call is auditable and policy-checked.
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

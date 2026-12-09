import Link from "next/link";
import { headers } from "next/headers";
import {
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  Layers,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { EasyCvBrandMark } from "@/components/shell/brand-mark";
import { LandingHeroPreview } from "@/components/templates/landing-hero-preview";
import { LandingTemplateStrip } from "@/components/templates/landing-template-strip";
import { ApplicationDestinations } from "@/components/templates/application-destinations";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const FAQ_ITEMS = [
  {
    question: "Are EasyCV resume templates ATS-friendly?",
    answer:
      "Our simple templates use one column, conventional headings and selectable text to help application systems read your experience. Two-column layouts are also available for direct sharing and modern workflows. ATS systems vary: always follow the employer's format requirements, and no template can guarantee a screening result.",
  },
  {
    question: "Can I build and test a resume without creating an account?",
    answer:
      "Yes. Open the editor immediately via Try Editor to write your resume, switch between all 24 templates, adjust alignment and typography, and inspect your live ATS readiness score. If you later create an account, your draft migrates automatically.",
  },
  {
    question: "How does one Master CV help when applying to different jobs?",
    answer:
      "Instead of maintaining dozens of disconnected Word or Google Docs files, you keep your full work history, projects, skills, and publications in one Master CV. From there, you can spin up focused, role-specific versions and matching cover letters in seconds while keeping every detail accurate.",
  },
  {
    question: "Does EasyCV rewrite my resume with built-in AI?",
    answer:
      "No. EasyCV never invents skills, metrics, or job titles behind your back. Every word stays 100% yours. If you do want to tailor drafts with your own AI assistant (such as Claude or ChatGPT), you can optionally connect it using EasyCV's built-in MCP server.",
  },
] as const;

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "EasyCV",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      description:
        "Free ATS-friendly resume and academic CV builder with 24 international templates, live ATS readiness checks, and pixel-exact PDF export.",
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ_ITEMS.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

export default async function HomePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />

      <header className="sticky top-0 z-30 border-b border-border/80 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight"
            >
              <EasyCvBrandMark className="size-8 rounded-lg" />
              <span className="font-display">EasyCV</span>
            </Link>
            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 sm:flex"
            >
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl text-xs font-medium"
                asChild
              >
                <Link href="/templates">Templates</Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl text-xs font-medium"
                asChild
              >
                <Link href="/try">Try Editor</Link>
              </Button>
            </nav>
          </div>
          <nav aria-label="Account" className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl font-medium"
              asChild
            >
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button size="sm" className="rounded-xl px-4 font-semibold" asChild>
              <Link href="/sign-up">Create account</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 py-12 sm:px-6 sm:py-16">
        {/* Editorial 2-Column Hero */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] lg:gap-12">
          <div className="min-w-0 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-secondary px-3 py-1.5 text-xs font-medium text-primary">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              <span>Made for Bangladesh. Ready for the world.</span>
            </div>

            <h1 className="max-w-xl font-display text-[2.7rem] leading-[1.06] font-bold tracking-tight text-foreground sm:text-6xl lg:text-[4.1rem]">
              Your next chapter<br />starts with a<br /><span className="text-primary">better CV.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Turn your experience into a clear, confident application.
              Build a professional CV for Bangladesh, international opportunities
              and remote teams — all in one workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="lg"
                className="h-11 rounded-xl px-6 font-semibold shadow-xs"
                asChild
              >
                <Link href="/try?template=dhaka-professional">Build my CV <ArrowRight className="size-4" /></Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-11 rounded-xl bg-white px-5 font-semibold"
                asChild
              >
                <Link href="/templates">Explore templates</Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" />Free to start</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" />A4 &amp; US Letter</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" />No watermarks</span>
            </div>
          </div>

          <LandingHeroPreview />
        </section>

        <ApplicationDestinations />

        {/* Live 1-Page Template Showcase */}
        <LandingTemplateStrip />

        {/* 3 Career-Oriented Value Pillars */}
        <section
          aria-labelledby="why-easycv-heading"
          className="space-y-6"
        >
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Built for Serious Applications
            </p>
            <h2
              id="why-easycv-heading"
              className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Everything recruiters look for — without formatting headaches
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
              <CardHeader className="space-y-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-muted/70 text-foreground">
                  <Layers className="size-4" />
                </span>
                <CardTitle className="font-display text-base">
                  Tailor for every role in seconds
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Keep one complete Master CV and create targeted resume
                  versions for specific job openings without losing your full
                  history.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Every tailored resume stays linked back to your verified career
                entries.
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
              <CardHeader className="space-y-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-muted/70 text-foreground">
                  <ShieldCheck className="size-4" />
                </span>
                <CardTitle className="font-display text-base">
                  A clear structure, wherever you apply
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Conventional headings, readable typography and selectable text
                  help hiring teams and application systems find your experience.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Includes single-column US/UK formats, Academic CVs, and balanced
                European layouts.
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-border/80 bg-white shadow-xs">
              <CardHeader className="space-y-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-muted/70 text-foreground">
                  <FileCheck2 className="size-4" />
                </span>
                <CardTitle className="font-display text-base">
                  Exact PDF export — plus optional AI via MCP
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  Your downloaded PDF matches your live editor preview down to
                  the millimeter, with full alignment, spacing, and margin
                  control.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Prefer tailoring with your own AI assistant? Connect securely
                via EasyCV&apos;s MCP server anytime.
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Career FAQ Accordion */}
        <section
          aria-labelledby="faq-heading"
          className="space-y-5 rounded-3xl border border-border/80 bg-white/95 p-6 shadow-xs sm:p-8"
        >
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Frequently Asked Questions
            </p>
            <h2
              id="faq-heading"
              className="font-display text-2xl font-bold tracking-tight text-foreground"
            >
              Common questions from job seekers
            </h2>
          </div>

          <div className="divide-y divide-border/70">
            {FAQ_ITEMS.map((item) => (
              <details key={item.question} className="group py-4 first:pt-2 last:pb-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/80 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <EasyCvBrandMark className="size-6 rounded-md" />
            <span className="font-semibold text-foreground">EasyCV</span>
            <span>· ATS-ready resumes &amp; academic CVs</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
            <Link href="/templates" className="hover:text-foreground">
              Templates
            </Link>
            <Link href="/try" className="hover:text-foreground">
              Try Editor
            </Link>
            <Link href="/sign-up" className="hover:text-foreground">
              Create account
            </Link>
            <Link href="/sign-in" className="hover:text-foreground">
              Sign in
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

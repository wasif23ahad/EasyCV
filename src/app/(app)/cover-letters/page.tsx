import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Download, Mail, PenLine, Sparkles } from "lucide-react";
import { auth } from "@/lib/auth";
import {
  DeleteCoverLetterButton,
  NewCoverLetterButton,
} from "@/components/cover-letters/cover-letter-list-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { normalizeCoverLetterContent } from "@/lib/cv/cover-letter";
import { getTemplateOrDefault } from "@/lib/cv/templates";
import { formatDisplayDate } from "@/lib/format-date";
import { listCoverLetters, listCvVersions } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function CoverLettersPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const [letters, versions] = await Promise.all([
    listCoverLetters(session.user.id, 50),
    listCvVersions(session.user.id, 50),
  ]);
  const versionTitleById = new Map(versions.map((v) => [v.id, v.title]));

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Cover Letters
        </h1>
        <p className="text-sm text-muted-foreground">
          Prefilled from your Master CV and styled with all 18 templates and
          Chromium PDF export — or drafted with your own AI via MCP (
          <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs">
            create_cover_letter
          </code>
          ).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <NewCoverLetterButton variant="tile" />

        {letters.map((letter) => {
          const content = normalizeCoverLetterContent(letter.content);
          const linkedTitle = letter.cvVersionId
            ? versionTitleById.get(letter.cvVersionId)
            : null;
          const templateName = getTemplateOrDefault(letter.templateId).name;
          const roleCompany =
            content.role && content.company
              ? `${content.role} @ ${content.company}`
              : content.company || content.role || "General application";

          return (
            <Card
              key={letter.id}
              className="flex min-h-[220px] flex-col justify-between rounded-2xl border-border/80 bg-white shadow-xs transition-shadow hover:shadow-md"
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-muted/70 text-foreground/80">
                      <Mail className="size-4" />
                    </span>
                    {letter.origin === "ai" ? (
                      <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-100">
                        <Sparkles className="size-3" />
                        Drafted via MCP
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Manual</Badge>
                    )}
                  </div>
                  <DeleteCoverLetterButton coverLetterId={letter.id} />
                </div>

                <div>
                  <CardTitle className="text-base leading-snug">
                    <Link
                      href={`/cover-letters/${letter.id}`}
                      className="hover:underline"
                    >
                      {letter.title}
                    </Link>
                  </CardTitle>
                  <CardDescription className="mt-0.5 truncate text-xs">
                    {roleCompany}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="space-y-2 pb-3 text-xs text-muted-foreground">
                {content.body ? (
                  <p className="line-clamp-3 leading-relaxed text-foreground/75">
                    {content.body}
                  </p>
                ) : (
                  <p className="italic text-muted-foreground/80">
                    Empty letter body — open builder to start writing.
                  </p>
                )}
                <p className="pt-1 text-[11px]">
                  {[
                    templateName,
                    linkedTitle ? `CV: ${linkedTitle}` : null,
                    `Rev ${letter.revision}`,
                    formatDisplayDate(letter.updatedAt),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </CardContent>

              <CardFooter className="gap-2 border-t border-border/60 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 rounded-xl"
                  asChild
                >
                  <Link href={`/cover-letters/${letter.id}`}>
                    <PenLine className="mr-1.5 size-3.5" />
                    Open builder
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  asChild
                >
                  <a
                    href={`/api/v1/cover-letters/${letter.id}/pdf?download=1`}
                  >
                    <Download className="mr-1 size-3.5" />
                    PDF
                  </a>
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

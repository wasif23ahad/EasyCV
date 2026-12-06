import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Mail, Sparkles } from "lucide-react";
import { auth } from "@/lib/auth";
import {
  DeleteCoverLetterButton,
  NewCoverLetterButton,
} from "@/components/cover-letters/cover-letter-list-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { normalizeCoverLetterContent } from "@/lib/cv/cover-letter";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cover Letters</h1>
          <p className="text-sm text-muted-foreground">
            Prefilled from your Master CV and styled with the same 12 templates
            and Chromium PDF renderer as your resumes.
          </p>
        </div>
        <NewCoverLetterButton />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Mail className="h-4 w-4" />
            Saved Cover Letters ({letters.length})
          </CardTitle>
          <CardDescription>
            Create cover letters manually or draft them with your own AI through
            MCP (<code className="rounded bg-muted px-1 py-0.5 text-xs">create_cover_letter</code>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {letters.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              No cover letters yet. Click &quot;New cover letter&quot; to start
              one prefilled with your Master CV sender details.
            </div>
          ) : (
            <div className="divide-y">
              {letters.map((letter) => {
                const content = normalizeCoverLetterContent(letter.content);
                const linkedTitle = letter.cvVersionId
                  ? versionTitleById.get(letter.cvVersionId)
                  : null;
                return (
                  <div
                    key={letter.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/cover-letters/${letter.id}`}
                          className="font-semibold text-foreground hover:underline"
                        >
                          {letter.title}
                        </Link>
                        {letter.origin === "ai" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">
                            <Sparkles className="h-3 w-3" />
                            Drafted via MCP
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Manual
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {[
                          content.role && content.company
                            ? `${content.role} @ ${content.company}`
                            : content.company || content.role,
                          linkedTitle ? `Linked CV: ${linkedTitle}` : null,
                          `Template: ${letter.templateId}`,
                          `Rev ${letter.revision}`,
                          `Updated ${letter.updatedAt.toLocaleDateString()}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/cover-letters/${letter.id}`}>
                          Open builder
                        </Link>
                      </Button>
                      <Button variant="ghost" size="sm" asChild>
                        <a href={`/api/v1/cover-letters/${letter.id}/pdf?download=1`}>
                          PDF
                        </a>
                      </Button>
                      <DeleteCoverLetterButton coverLetterId={letter.id} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

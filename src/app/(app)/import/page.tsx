import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ImportReviewClient } from "@/components/import/import-review-client";
import { getMasterCvSnapshot, listRecentImportJobs } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const [master, recentJobs] = await Promise.all([
    getMasterCvSnapshot(session.user.id),
    listRecentImportJobs(session.user.id, 10),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import Resume</h1>
        <p className="text-sm text-muted-foreground">
          Parse an existing PDF, DOCX, or plain-text resume into your Master CV
          with a full review screen before saving.
        </p>
      </div>

      <ImportReviewClient
        hasExistingMasterCv={Boolean(master.id)}
        initialMasterRevision={master.revision}
        initialRecentImports={recentJobs.map((row) => ({
          id: row.id,
          sourceType: row.sourceType,
          fileName: row.fileName,
          status: row.status,
          warningCount: Array.isArray(row.warnings) ? row.warnings.length : 0,
          createdAt: row.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}

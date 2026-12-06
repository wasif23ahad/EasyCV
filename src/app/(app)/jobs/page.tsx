import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { JobTrackerClient } from "@/components/jobs/job-tracker-client";
import {
  listCoverLetters,
  listCvVersions,
  listJobsWithDetails,
} from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ selected?: string | string[] }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const resolvedSearch = await searchParams;
  const selected = Array.isArray(resolvedSearch.selected)
    ? resolvedSearch.selected[0]
    : resolvedSearch.selected;

  const [jobs, versions, letters] = await Promise.all([
    listJobsWithDetails(session.user.id, { limit: 200 }),
    listCvVersions(session.user.id, 100),
    listCoverLetters(session.user.id, 100),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Job Tracker</h1>
        <p className="text-sm text-muted-foreground">
          Track applications across Kanban and Table views, link tailored CVs
          and cover letters, manage follow-up tasks, and monitor pipeline stats.
        </p>
      </div>

      <JobTrackerClient
        initialJobs={jobs}
        cvVersions={versions.map((v) => ({ id: v.id, title: v.title }))}
        coverLetters={letters.map((c) => ({ id: c.id, title: c.title }))}
        initialSelectedJobId={selected ?? null}
      />
    </div>
  );
}

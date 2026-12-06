export const JOB_STATUSES = [
  "wishlist",
  "applied",
  "interviewing",
  "offer",
  "rejected",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export interface JobStatusMeta {
  id: JobStatus;
  label: string;
  badgeClass: string;
}

export const JOB_STATUS_META: readonly JobStatusMeta[] = [
  {
    id: "wishlist",
    label: "Wishlist",
    badgeClass: "bg-slate-100 text-slate-800",
  },
  {
    id: "applied",
    label: "Applied",
    badgeClass: "bg-blue-100 text-blue-800",
  },
  {
    id: "interviewing",
    label: "Interviewing",
    badgeClass: "bg-amber-100 text-amber-900",
  },
  {
    id: "offer",
    label: "Offer",
    badgeClass: "bg-emerald-100 text-emerald-800",
  },
  {
    id: "rejected",
    label: "Rejected",
    badgeClass: "bg-rose-100 text-rose-800",
  },
];

export interface JobDocumentLinkSummary {
  id: string;
  cvVersionId: string | null;
  coverLetterId: string | null;
}

export interface JobTaskSummary {
  id: string;
  jobId: string;
  title: string;
  dueAt: string | null;
  completed: boolean;
  createdAt: string;
}

export interface TrackedJobSummary {
  id: string;
  company: string;
  role: string;
  status: JobStatus;
  location: string | null;
  url: string | null;
  salaryRange: string | null;
  description: string | null;
  notes: string | null;
  appliedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  linkedDocuments: JobDocumentLinkSummary[];
  tasks: JobTaskSummary[];
}

export interface JobTrackerStats {
  totalJobs: number;
  countsByStatus: Record<JobStatus, number>;
  activePipelineCount: number;
  submittedCount: number;
  responseRatePct: number;
  offerRatePct: number;
  openTasksCount: number;
  completedTasksCount: number;
  overdueTasksCount: number;
}

export function isJobStatus(value: string): value is JobStatus {
  return (JOB_STATUSES as readonly string[]).includes(value);
}

export function computeJobTrackerStats(
  jobs: readonly Pick<TrackedJobSummary, "status" | "tasks">[],
  nowMs: number = Date.now(),
): JobTrackerStats {
  const countsByStatus: Record<JobStatus, number> = {
    wishlist: 0,
    applied: 0,
    interviewing: 0,
    offer: 0,
    rejected: 0,
  };

  let openTasksCount = 0;
  let completedTasksCount = 0;
  let overdueTasksCount = 0;

  for (const item of jobs) {
    countsByStatus[item.status] += 1;
    for (const task of item.tasks) {
      if (task.completed) {
        completedTasksCount += 1;
      } else {
        openTasksCount += 1;
        if (task.dueAt) {
          const dueMs = Date.parse(task.dueAt);
          if (Number.isFinite(dueMs) && dueMs < nowMs) {
            overdueTasksCount += 1;
          }
        }
      }
    }
  }

  const submittedCount =
    countsByStatus.applied +
    countsByStatus.interviewing +
    countsByStatus.offer +
    countsByStatus.rejected;
  const activePipelineCount =
    countsByStatus.applied + countsByStatus.interviewing + countsByStatus.offer;
  const positiveResponses = countsByStatus.interviewing + countsByStatus.offer;

  const responseRatePct =
    submittedCount > 0
      ? Math.round((positiveResponses / submittedCount) * 100)
      : 0;
  const offerRatePct =
    submittedCount > 0
      ? Math.round((countsByStatus.offer / submittedCount) * 100)
      : 0;

  return {
    totalJobs: jobs.length,
    countsByStatus,
    activePipelineCount,
    submittedCount,
    responseRatePct,
    offerRatePct,
    openTasksCount,
    completedTasksCount,
    overdueTasksCount,
  };
}

export function filterTrackedJobs<
  T extends Pick<
    TrackedJobSummary,
    "company" | "role" | "status" | "location" | "notes"
  >,
>(
  jobs: readonly T[],
  options: { query?: string; status?: JobStatus | "all" },
): T[] {
  const normalizedQuery = (options.query ?? "").trim().toLowerCase();
  const statusFilter = options.status ?? "all";

  return jobs.filter((item) => {
    if (statusFilter !== "all" && item.status !== statusFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [
      item.company,
      item.role,
      item.location ?? "",
      item.notes ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

import { describe, expect, it } from "vitest";
import {
  computeJobTrackerStats,
  filterTrackedJobs,
  type TrackedJobSummary,
} from "./stats";

const now = Date.parse("2026-12-06T12:00:00.000Z");

const sampleJobs: TrackedJobSummary[] = [
  {
    id: "j-1",
    company: "Northwind Cloud",
    role: "Staff Platform Engineer",
    status: "interviewing",
    location: "Remote",
    url: "https://northwind.example.com/jobs/1",
    salaryRange: "$190k–$220k",
    description: null,
    notes: "System design round scheduled",
    appliedAt: "2026-12-01T00:00:00.000Z",
    sortOrder: 0,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    linkedDocuments: [],
    tasks: [
      {
        id: "t-1",
        jobId: "j-1",
        title: "Prep architecture notes",
        dueAt: "2026-12-05T00:00:00.000Z", // overdue
        completed: false,
        createdAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "t-2",
        jobId: "j-1",
        title: "Send intro email",
        dueAt: "2026-12-02T00:00:00.000Z",
        completed: true,
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ],
  },
  {
    id: "j-2",
    company: "Helios Labs",
    role: "Senior Backend Engineer",
    status: "offer",
    location: "Austin, TX",
    url: null,
    salaryRange: null,
    description: null,
    notes: "Reviewing equity package",
    appliedAt: "2026-11-20T00:00:00.000Z",
    sortOrder: 0,
    createdAt: "2026-11-20T00:00:00.000Z",
    updatedAt: "2026-12-04T00:00:00.000Z",
    linkedDocuments: [],
    tasks: [
      {
        id: "t-3",
        jobId: "j-2",
        title: "Compare benefits",
        dueAt: "2026-12-10T00:00:00.000Z",
        completed: false,
        createdAt: "2026-12-04T00:00:00.000Z",
      },
    ],
  },
  {
    id: "j-3",
    company: "Beacon Data",
    role: "Infrastructure Engineer",
    status: "applied",
    location: "New York, NY",
    url: null,
    salaryRange: null,
    description: null,
    notes: null,
    appliedAt: "2026-12-02T00:00:00.000Z",
    sortOrder: 0,
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
    linkedDocuments: [],
    tasks: [],
  },
  {
    id: "j-4",
    company: "Atlas AI",
    role: "Distributed Systems Engineer",
    status: "rejected",
    location: "San Francisco, CA",
    url: null,
    salaryRange: null,
    description: null,
    notes: null,
    appliedAt: "2026-11-15T00:00:00.000Z",
    sortOrder: 0,
    createdAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
    linkedDocuments: [],
    tasks: [],
  },
  {
    id: "j-5",
    company: "Pinecrest Systems",
    role: "Principal Engineer",
    status: "wishlist",
    location: "Seattle, WA",
    url: null,
    salaryRange: null,
    description: null,
    notes: "Wait for Q1 opening",
    appliedAt: null,
    sortOrder: 0,
    createdAt: "2026-12-05T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    linkedDocuments: [],
    tasks: [],
  },
];

describe("job tracker stats and search filters", () => {
  it("computes counts, pipeline size, response/offer rates, and overdue tasks accurately", () => {
    const stats = computeJobTrackerStats(sampleJobs, now);
    expect(stats.totalJobs).toBe(5);
    expect(stats.countsByStatus).toEqual({
      wishlist: 1,
      applied: 1,
      interviewing: 1,
      offer: 1,
      rejected: 1,
    });
    expect(stats.submittedCount).toBe(4);
    expect(stats.activePipelineCount).toBe(3);
    expect(stats.responseRatePct).toBe(50); // 2 of 4 submitted reached interviewing/offer
    expect(stats.offerRatePct).toBe(25); // 1 of 4 submitted reached offer
    expect(stats.openTasksCount).toBe(2);
    expect(stats.completedTasksCount).toBe(1);
    expect(stats.overdueTasksCount).toBe(1);
  });

  it("filters jobs by status and free-text query across company, role, location, and notes", () => {
    expect(filterTrackedJobs(sampleJobs, { status: "offer" })).toHaveLength(1);
    expect(filterTrackedJobs(sampleJobs, { query: "austin" }).map((j) => j.id)).toEqual(["j-2"]);
    expect(filterTrackedJobs(sampleJobs, { query: "system design" }).map((j) => j.id)).toEqual(["j-1"]);
    expect(
      filterTrackedJobs(sampleJobs, { status: "wishlist", query: "pinecrest" }).map(
        (j) => j.id,
      ),
    ).toEqual(["j-5"]);
  });
});

"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Briefcase,
  CheckSquare,
  ExternalLink,
  FileText,
  Kanban,
  Link2,
  Mail,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  JOB_STATUSES,
  JOB_STATUS_META,
  computeJobTrackerStats,
  filterTrackedJobs,
  type JobStatus,
  type TrackedJobSummary,
} from "@/lib/jobs/stats";

export interface JobTrackerClientProps {
  initialJobs: TrackedJobSummary[];
  cvVersions: ReadonlyArray<{ id: string; title: string }>;
  coverLetters: ReadonlyArray<{ id: string; title: string }>;
  initialSelectedJobId?: string | null;
}

export function JobTrackerClient({
  initialJobs,
  cvVersions,
  coverLetters,
  initialSelectedJobId = null,
}: JobTrackerClientProps) {
  const [jobs, setJobs] = useState<TrackedJobSummary[]>(initialJobs);
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatus | "all">("all");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    initialSelectedJobId,
  );
  const [draggingJobId, setDraggingJobId] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newCompany, setNewCompany] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newStatus, setNewStatus] = useState<JobStatus>("wishlist");
  const [newLocation, setNewLocation] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newSalary, setNewSalary] = useState("");
  const [newCvVersionId, setNewCvVersionId] = useState("");
  const [newCoverLetterId, setNewCoverLetterId] = useState("");
  const [creating, setCreating] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");
  const [linkCvId, setLinkCvId] = useState("");
  const [linkClId, setLinkClId] = useState("");
  const [savingDetail, setSavingDetail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cvTitleById = useMemo(
    () => new Map(cvVersions.map((v) => [v.id, v.title])),
    [cvVersions],
  );
  const clTitleById = useMemo(
    () => new Map(coverLetters.map((c) => [c.id, c.title])),
    [coverLetters],
  );

  const stats = useMemo(() => computeJobTrackerStats(jobs), [jobs]);
  const filteredJobs = useMemo(
    () => filterTrackedJobs(jobs, { query, status: statusFilter }),
    [jobs, query, statusFilter],
  );

  const selectedJob = useMemo(
    () => jobs.find((item) => item.id === selectedJobId) ?? null,
    [jobs, selectedJobId],
  );

  function upsertJobInState(updated: TrackedJobSummary) {
    setJobs((prev) => {
      const exists = prev.some((j) => j.id === updated.id);
      return exists
        ? prev.map((j) => (j.id === updated.id ? updated : j))
        : [updated, ...prev];
    });
  }

  async function handleCreateJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    if (!newCompany.trim() || !newRole.trim()) {
      setErrorMessage("Company and role are required.");
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: newCompany.trim(),
          role: newRole.trim(),
          status: newStatus,
          location: newLocation.trim() || undefined,
          url: newUrl.trim() || undefined,
          salaryRange: newSalary.trim() || undefined,
          cvVersionId: newCvVersionId || undefined,
          coverLetterId: newCoverLetterId || undefined,
        }),
      });
      const data = (await response.json()) as {
        job?: TrackedJobSummary;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.job) {
        setErrorMessage(data.message ?? data.error ?? "Failed to create job.");
        return;
      }

      upsertJobInState(data.job);
      setSelectedJobId(data.job.id);
      setNewCompany("");
      setNewRole("");
      setNewLocation("");
      setNewUrl("");
      setNewSalary("");
      setNewCvVersionId("");
      setNewCoverLetterId("");
      setShowAddForm(false);
    } catch {
      setErrorMessage("Network error creating job.");
    } finally {
      setCreating(false);
    }
  }

  async function handlePatchJob(
    jobId: string,
    patch: Record<string, unknown>,
  ) {
    setErrorMessage(null);
    setSavingDetail(true);
    try {
      const response = await fetch(`/api/v1/jobs/${encodeURIComponent(jobId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json()) as {
        job?: TrackedJobSummary;
        error?: string;
        message?: string;
      };
      if (!response.ok || !data.job) {
        setErrorMessage(data.message ?? data.error ?? "Failed to update job.");
        return;
      }
      upsertJobInState(data.job);
    } catch {
      setErrorMessage("Network error updating job.");
    } finally {
      setSavingDetail(false);
    }
  }

  async function handleDeleteJob(jobId: string) {
    setErrorMessage(null);
    const response = await fetch(`/api/v1/jobs/${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    });
    if (response.ok) {
      setJobs((prev) => prev.filter((item) => item.id !== jobId));
      if (selectedJobId === jobId) {
        setSelectedJobId(null);
      }
    }
  }

  async function handleAddTask(jobId: string) {
    if (!newTaskTitle.trim()) return;
    setErrorMessage(null);
    const response = await fetch(
      `/api/v1/jobs/${encodeURIComponent(jobId)}/tasks`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          dueAt: newTaskDue || null,
        }),
      },
    );
    const data = (await response.json()) as {
      task?: TrackedJobSummary["tasks"][number];
    };
    if (response.ok && data.task) {
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, tasks: [...j.tasks, data.task!] } : j,
        ),
      );
      setNewTaskTitle("");
      setNewTaskDue("");
    }
  }

  async function handleToggleTask(
    jobId: string,
    taskId: string,
    completed: boolean,
  ) {
    const response = await fetch(
      `/api/v1/jobs/${encodeURIComponent(jobId)}/tasks`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, completed }),
      },
    );
    const data = (await response.json()) as {
      task?: TrackedJobSummary["tasks"][number];
    };
    if (response.ok && data.task) {
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                tasks: j.tasks.map((t) => (t.id === taskId ? data.task! : t)),
              }
            : j,
        ),
      );
    }
  }

  async function handleDeleteTask(jobId: string, taskId: string) {
    const response = await fetch(
      `/api/v1/jobs/${encodeURIComponent(jobId)}/tasks?taskId=${encodeURIComponent(taskId)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? { ...j, tasks: j.tasks.filter((t) => t.id !== taskId) }
            : j,
        ),
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div
        data-testid="job-tracker-stats"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Card className="rounded-2xl border-border/80 bg-white/90 shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription>Total Tracked Jobs</CardDescription>
            <CardTitle className="text-2xl">{stats.totalJobs}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {stats.countsByStatus.wishlist} wishlist · {stats.submittedCount}{" "}
            submitted
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 bg-white/90 shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription>Active Pipeline</CardDescription>
            <CardTitle className="text-2xl">
              {stats.activePipelineCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {stats.countsByStatus.applied} applied ·{" "}
            {stats.countsByStatus.interviewing} interviewing ·{" "}
            {stats.countsByStatus.offer} offer
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 bg-white/90 shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription>Interview / Offer Rate</CardDescription>
            <CardTitle className="text-2xl">{stats.responseRatePct}%</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Offer rate: {stats.offerRatePct}% ({stats.countsByStatus.offer} of{" "}
            {stats.submittedCount} submitted)
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 bg-white/90 shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription>Open Tasks</CardDescription>
            <CardTitle className="text-2xl">{stats.openTasksCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {stats.completedTasksCount} completed
            {stats.overdueTasksCount > 0
              ? ` · ${stats.overdueTasksCount} overdue`
              : ""}
          </CardContent>
        </Card>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search tracked jobs"
              placeholder="Search company, role, notes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-9 w-64 rounded-xl bg-white/90 pl-9"
            />
          </div>

          <NativeSelect
            aria-label="Filter by status"
            wrapperClassName="w-40"
            className="h-9 rounded-xl bg-white/90 text-xs font-medium"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as JobStatus | "all")
            }
          >
            <option value="all">All statuses</option>
            {JOB_STATUS_META.map((meta) => (
              <option key={meta.id} value={meta.id}>
                {meta.label}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border/80 bg-white/90 p-0.5 shadow-2xs">
            <Button
              type="button"
              size="sm"
              variant={view === "kanban" ? "default" : "ghost"}
              className="h-8 rounded-lg px-2.5 text-xs"
              onClick={() => setView("kanban")}
            >
              <Kanban className="mr-1.5 h-3.5 w-3.5" />
              Board
            </Button>
            <Button
              type="button"
              size="sm"
              variant={view === "table" ? "default" : "ghost"}
              className="h-8 rounded-lg px-2.5 text-xs"
              onClick={() => setView("table")}
            >
              <Table2 className="mr-1.5 h-3.5 w-3.5" />
              Table
            </Button>
          </div>

          <Button
            type="button"
            className="h-9 rounded-xl px-4 font-semibold"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add job
          </Button>
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Add Job Form */}
      {showAddForm ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Track a Job Application</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="job-new-company" className="text-xs">
                    Company *
                  </Label>
                  <Input
                    id="job-new-company"
                    required
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="Northwind Cloud"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-role" className="text-xs">
                    Role *
                  </Label>
                  <Input
                    id="job-new-role"
                    required
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="Senior Backend Engineer"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-status" className="text-xs">
                    Status
                  </Label>
                  <select
                    id="job-new-status"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as JobStatus)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  >
                    {JOB_STATUS_META.map((meta) => (
                      <option key={meta.id} value={meta.id}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-location" className="text-xs">
                    Location
                  </Label>
                  <Input
                    id="job-new-location"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Remote / San Francisco"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-salary" className="text-xs">
                    Salary range
                  </Label>
                  <Input
                    id="job-new-salary"
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                    placeholder="$170k–$200k"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-url" className="text-xs">
                    Posting URL
                  </Label>
                  <Input
                    id="job-new-url"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-cv" className="text-xs">
                    Link CV version (optional)
                  </Label>
                  <select
                    id="job-new-cv"
                    value={newCvVersionId}
                    onChange={(e) => setNewCvVersionId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  >
                    <option value="">None</option>
                    {cvVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="job-new-cl" className="text-xs">
                    Link cover letter (optional)
                  </Label>
                  <select
                    id="job-new-cl"
                    value={newCoverLetterId}
                    onChange={(e) => setNewCoverLetterId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                  >
                    <option value="">None</option>
                    {coverLetters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? "Saving..." : "Save job"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Main Content + Optional Detail Side Panel */}
      <div
        className={`grid gap-6 ${
          selectedJob ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""
        }`}
      >
        <div>
          {view === "kanban" ? (
            <div
              data-testid="job-kanban-board"
              className="grid gap-3 md:grid-cols-3 xl:grid-cols-5"
            >
              {JOB_STATUS_META.map((col) => {
                const colJobs = filteredJobs.filter(
                  (item) => item.status === col.id,
                );
                return (
                  <div
                    key={col.id}
                    data-kanban-column={col.id}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={() => {
                      if (draggingJobId) {
                        void handlePatchJob(draggingJobId, { status: col.id });
                        setDraggingJobId(null);
                      }
                    }}
                    className="flex min-h-[290px] flex-col gap-2.5 rounded-2xl border border-border/80 bg-white/60 p-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${col.badgeClass}`}
                      >
                        {col.label}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {colJobs.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`New in ${col.label}`}
                      onClick={() => {
                        setNewStatus(col.id);
                        setShowAddForm(true);
                      }}
                      className="flex h-8 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-white/80 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                    >
                      <Plus className="size-3" />
                      New
                    </button>

                    {colJobs.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/70 p-3 text-center text-[11px] text-muted-foreground">
                        Drop jobs here
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {colJobs.map((item) => {
                          const openTasks = item.tasks.filter(
                            (t) => !t.completed,
                          ).length;
                          const isSelected = selectedJobId === item.id;
                          return (
                            <div
                              key={item.id}
                              draggable
                              onDragStart={() => setDraggingJobId(item.id)}
                              onDragEnd={() => setDraggingJobId(null)}
                              onClick={() => setSelectedJobId(item.id)}
                              className={`cursor-pointer rounded-xl border bg-white p-3 text-xs shadow-xs transition-all hover:border-primary/50 hover:shadow-sm ${
                                isSelected ? "border-primary ring-1 ring-primary" : "border-border/80"
                              }`}
                            >
                              <div className="font-semibold text-foreground">
                                {item.role}
                              </div>
                              <div className="mt-0.5 text-muted-foreground">
                                {item.company}
                              </div>
                              {item.location || item.salaryRange ? (
                                <div className="mt-1 text-[11px] text-muted-foreground">
                                  {[item.location, item.salaryRange]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </div>
                              ) : null}
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                {item.linkedDocuments.length > 0 ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5">
                                    <Link2 className="h-3 w-3" />
                                    {item.linkedDocuments.length}
                                  </span>
                                ) : null}
                                {openTasks > 0 ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-amber-900">
                                    <CheckSquare className="h-3 w-3" />
                                    {openTasks}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <Card data-testid="job-table-view">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-muted/30 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-medium">Role &amp; Company</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Linked Docs</th>
                        <th className="px-4 py-3 font-medium">Open Tasks</th>
                        <th className="px-4 py-3 font-medium">Updated</th>
                        <th className="px-4 py-3 text-right font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredJobs.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-8 text-center text-xs text-muted-foreground"
                          >
                            No matching jobs found.
                          </td>
                        </tr>
                      ) : (
                        filteredJobs.map((item) => {
                          const openTasks = item.tasks.filter(
                            (t) => !t.completed,
                          ).length;
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-muted/20"
                            >
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  className="text-left hover:underline"
                                  onClick={() => setSelectedJobId(item.id)}
                                >
                                  <div className="font-medium text-foreground">
                                    {item.role}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {item.company}
                                    {item.location ? ` · ${item.location}` : ""}
                                  </div>
                                </button>
                              </td>
                              <td className="px-4 py-3">
                                <select
                                  aria-label={`Status for ${item.company}`}
                                  value={item.status}
                                  onChange={(e) =>
                                    void handlePatchJob(item.id, {
                                      status: e.target.value,
                                    })
                                  }
                                  className="rounded border border-input bg-transparent px-2 py-1 text-xs"
                                >
                                  {JOB_STATUS_META.map((meta) => (
                                    <option key={meta.id} value={meta.id}>
                                      {meta.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">
                                {item.linkedDocuments.length}
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">
                                {openTasks}
                              </td>
                              <td className="px-4 py-3 text-xs text-muted-foreground">
                                {new Date(item.updatedAt).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSelectedJobId(item.id)}
                                  >
                                    Details
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label="Delete job"
                                    onClick={() => void handleDeleteJob(item.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Selected Job Details, Linked Documents & Tasks */}
        {selectedJob ? (
          <Card data-testid="job-detail-panel" className="h-fit">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
              <div>
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <Briefcase className="h-4 w-4" />
                  {selectedJob.role}
                </CardTitle>
                <CardDescription className="text-xs">
                  {selectedJob.company}
                  {selectedJob.location ? ` · ${selectedJob.location}` : ""}
                </CardDescription>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Close job details"
                onClick={() => setSelectedJobId(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>

            <CardContent className="space-y-5 text-xs">
              {/* Status & Link */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="detail-job-status" className="text-xs">
                    Stage
                  </Label>
                  <select
                    id="detail-job-status"
                    value={selectedJob.status}
                    disabled={savingDetail}
                    onChange={(e) =>
                      void handlePatchJob(selectedJob.id, {
                        status: e.target.value,
                      })
                    }
                    className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
                  >
                    {JOB_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {JOB_STATUS_META.find((m) => m.id === st)?.label ?? st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Posting</Label>
                  {selectedJob.url ? (
                    <a
                      href={selectedJob.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 text-primary hover:underline"
                    >
                      Open listing
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <div className="flex h-8 items-center text-muted-foreground">
                      No URL saved
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1">
                <Label htmlFor="detail-job-notes" className="text-xs">
                  Notes
                </Label>
                <textarea
                  id="detail-job-notes"
                  rows={3}
                  defaultValue={selectedJob.notes ?? ""}
                  key={`${selectedJob.id}-notes`}
                  onBlur={(e) => {
                    if (e.target.value !== (selectedJob.notes ?? "")) {
                      void handlePatchJob(selectedJob.id, {
                        notes: e.target.value,
                      });
                    }
                  }}
                  placeholder="Interview contacts, feedback, compensation notes..."
                  className="flex w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs shadow-xs"
                />
              </div>

              {/* Linked Documents */}
              <div className="space-y-2 border-t pt-4">
                <h3 className="font-semibold uppercase tracking-wide text-muted-foreground">
                  Linked Documents ({selectedJob.linkedDocuments.length})
                </h3>

                {selectedJob.linkedDocuments.length > 0 ? (
                  <ul className="space-y-1.5">
                    {selectedJob.linkedDocuments.map((link) => (
                      <li
                        key={link.id}
                        className="flex items-center justify-between gap-2 rounded border px-2 py-1.5"
                      >
                        <div className="flex flex-col gap-0.5">
                          {link.cvVersionId ? (
                            <Link
                              href={`/versions/${link.cvVersionId}`}
                              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
                            >
                              <FileText className="h-3 w-3" />
                              {cvTitleById.get(link.cvVersionId) ?? "CV Version"}
                            </Link>
                          ) : null}
                          {link.coverLetterId ? (
                            <Link
                              href={`/cover-letters/${link.coverLetterId}`}
                              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
                            >
                              <Mail className="h-3 w-3" />
                              {clTitleById.get(link.coverLetterId) ??
                                "Cover Letter"}
                            </Link>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          aria-label="Unlink document"
                          onClick={() =>
                            void handlePatchJob(selectedJob.id, {
                              unlinkDocumentId: link.id,
                            })
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">
                    No CV or cover letter linked yet.
                  </p>
                )}

                <div className="grid gap-1.5 pt-1">
                  <select
                    aria-label="Select CV version to link"
                    value={linkCvId}
                    onChange={(e) => setLinkCvId(e.target.value)}
                    className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
                  >
                    <option value="">Choose CV version...</option>
                    {cvVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Select cover letter to link"
                    value={linkClId}
                    onChange={(e) => setLinkClId(e.target.value)}
                    className="flex h-8 w-full rounded-md border border-input bg-transparent px-2 text-xs"
                  >
                    <option value="">Choose cover letter...</option>
                    {coverLetters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!linkCvId && !linkClId}
                    onClick={() => {
                      void handlePatchJob(selectedJob.id, {
                        ...(linkCvId ? { linkCvVersionId: linkCvId } : {}),
                        ...(linkClId ? { linkCoverLetterId: linkClId } : {}),
                      }).then(() => {
                        setLinkCvId("");
                        setLinkClId("");
                      });
                    }}
                  >
                    <Link2 className="mr-1.5 h-3.5 w-3.5" />
                    Link selected document
                  </Button>
                </div>
              </div>

              {/* Tasks Checklist */}
              <div className="space-y-2 border-t pt-4">
                <h3 className="font-semibold uppercase tracking-wide text-muted-foreground">
                  Tasks ({selectedJob.tasks.length})
                </h3>

                {selectedJob.tasks.length > 0 ? (
                  <ul className="space-y-1.5">
                    {selectedJob.tasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-2 rounded border px-2 py-1.5"
                      >
                        <label className="flex flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={(e) =>
                              void handleToggleTask(
                                selectedJob.id,
                                task.id,
                                e.target.checked,
                              )
                            }
                          />
                          <span
                            className={
                              task.completed
                                ? "text-muted-foreground line-through"
                                : "text-foreground"
                            }
                          >
                            {task.title}
                            {task.dueAt ? (
                              <span className="ml-1.5 text-[10px] text-muted-foreground">
                                (due {task.dueAt.slice(0, 10)})
                              </span>
                            ) : null}
                          </span>
                        </label>
                        <button
                          type="button"
                          aria-label="Delete task"
                          onClick={() =>
                            void handleDeleteTask(selectedJob.id, task.id)
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">No tasks yet.</p>
                )}

                <div className="flex gap-1.5 pt-1">
                  <Input
                    aria-label="New task title"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add follow-up task..."
                    className="h-8 text-xs"
                  />
                  <Input
                    aria-label="New task due date"
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="h-8 w-32 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0"
                    onClick={() => void handleAddTask(selectedJob.id)}
                  >
                    Add
                  </Button>
                </div>
              </div>

              <div className="flex justify-end border-t pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => void handleDeleteJob(selectedJob.id)}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Delete job
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

# EasyCV — Multi-Agent Session State (`STATE.md`)

This file is the live handoff log shared across all coding agents (**ZAI / ZCode** and **Gemini Antigravity**).

- **`docs/plan.md`** is the source of truth for architecture, milestones, and checklists.
- **`AGENTS.md`** is the source of truth for hard rules and engineering conventions.
- **`STATE.md`** (this file) is the source of truth for *where the last agent stopped*, *what is uncommitted or blocked*, and *what the next agent should do immediately*.

## Sync Protocol (Required for Every Agent)

1. **At session start:** Read `AGENTS.md`, `STATE.md`, and the active milestone in `docs/plan.md`. Run `git status` and `git log -n 5 --oneline` to verify the repo matches this file (if they differ, trust git and reconcile `STATE.md`).
2. **During work:** Stay on the `development` branch. Tick completed items in `docs/plan.md` as you finish them.
3. **Before ending a session (or before hitting token/context limits):**
   - Update **Current Snapshot**, **Active Work & Local State**, **Blockers & Open Decisions**, and **Next Actions** below.
   - Prepend a new entry to **Session Log** (newest first) using the template at the bottom.
   - Record exact uncommitted files, partial work, and test/check outcomes honestly.
   - Keep `STATE.md` concise (keep the newest ~10–15 session entries; older detail lives in git history).
   - **Never** paste secrets, API keys, MCP tokens, or raw FlowCV code/assets/account data from `research/` into `STATE.md`.

---

## Current Snapshot

| Field | Value |
|---|---|
| **Last Updated** | `2026-12-06 19:55 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Neon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 8 Job tracker commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 8 commit) |
| **Active Milestone** | **Milestone 9: Hardening** (`not started` — **Milestones 0–8 are `done`**) |
| **Verification Status** | `npm run check` (`tsc` + `eslint` + 34 test files / 131 Vitest tests): PASS; `npm run build`: PASS; `npm run test:e2e`: PASS (16 passed, 6 DB-dependent E2E tests skipped while Docker Postgres is offline) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`003e332`).
  - **Milestone 3 (`Rendering`)**: Done (`651ae42`).
  - **Milestone 4 (`MCP server`)**: Done (`f56b71f`, synced to `main`).
  - **Milestone 5 (`Master CV and editor`)**: Done (`4ded98b`).
  - **Milestone 6 (`Import`)**: Done (`1a5e45f`).
  - **Milestone 7 (`Cover letters`)**: Done (`fbba0cb`).
  - **Milestone 8 (`Job tracker`)**: Done:
    - **Pure-TS stats & filtering (`src/lib/jobs/stats.ts` + `stats.test.ts`):** `JOB_STATUSES`, `JOB_STATUS_META`, `computeJobTrackerStats()` (counts by stage, active pipeline, interview/offer rates, open/completed/overdue tasks), and `filterTrackedJobs()`.
    - **DB Queries & REST APIs:** Added `listJobsWithDetails`, `getJobWithDetails`, `deleteJobRow`, `unlinkJobDocument`, `insertJobTask`, `updateJobTask`, `deleteJobTask` in `src/lib/mcp/queries.ts`; built `/api/v1/jobs` (`GET`/`POST`), `/api/v1/jobs/[jobId]` (`GET`/`PATCH`/`DELETE`), and `/api/v1/jobs/[jobId]/tasks` (`POST`/`PATCH`/`DELETE`).
    - **Expanded MCP job tools:** Upgraded `upsert_job` & `list_jobs` (linked documents, open task counts, stats, `jobUrl`) and added `get_job` (`jobs:read`) and `upsert_job_task` (`jobs:write`) — 21 deterministic MCP tools total (`src/lib/mcp/tools.test.ts` updated).
    - **UI & E2E:** Built `/jobs` (`src/app/(app)/jobs/page.tsx`, `src/components/jobs/job-tracker-client.tsx`) with 5-column drag-and-drop Kanban board, Table view toggle, search & status filters, stats cards, job detail panel (notes, linked CV versions & cover letters, task checklist with due dates), nav link in `src/app/(app)/layout.tsx`, and `tests/e2e/jobs.spec.ts`.
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures, REA helper scripts, and Milestone 6 one-off patch helpers.

---

## Blockers & Open Decisions

1. **Docker Desktop / Postgres live smoke check (carry-over from Milestones 1, 4–8):**
   - Start Docker Desktop and run `docker compose up -d postgres && npm run db:migrate && npm run test:e2e` to execute all 6 currently skipped live-DB E2E tests against real PostgreSQL.
2. **No code blockers for Milestone 9:** All v1 product features are complete; Milestone 9 is the final hardening pass (rate limits, CSP/security headers, email verification & password reset flows, account export & delete, production Dockerfile, and deployment notes).

---

## Next Actions

1. Begin **Milestone 9: Hardening** (`docs/plan.md` lines 241–248):
   - Rate limits on auth, API write endpoints, and PDF/import routes (shared lightweight fixed-window rate limiter + unit tests).
   - Security headers & CSP in `next.config.ts` / middleware (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`).
   - Email verification & password reset flows (Better Auth hooks/config + `/forgot-password`, `/reset-password`, `/verify-email` UI + pluggable SMTP/console dev mailer).
   - Account settings UI (`/settings/account`) with full JSON data export (`GET /api/v1/account/export`) and confirmed account deletion (`DELETE /api/v1/account`).
   - Hardened multi-stage production `Dockerfile` (installing Chromium system deps + non-root runtime user + standalone Next.js build) and `docs/deployment.md` deployment notes.
   - Add unit + Playwright E2E tests, verify `npm run check`, `npm run build`, and `npm run test:e2e`, tick Milestone 9 in `docs/plan.md`, update `STATE.md`, commit, and push to `origin/development`.

---

## Session Log (Newest First)

### 2026-12-06 19:55 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 8 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented pure-TS `src/lib/jobs/stats.ts` + `stats.test.ts`.
  - Added job/document/task DB queries to `src/lib/mcp/queries.ts` and built `/api/v1/jobs`, `/api/v1/jobs/[jobId]`, and `/api/v1/jobs/[jobId]/tasks`.
  - Upgraded `upsert_job` / `list_jobs` and added `get_job` & `upsert_job_task` MCP tools (21 deterministic tools total).
  - Built `/jobs` Kanban & Table views with stats, linked documents, and task checklists (`src/app/(app)/jobs/page.tsx`, `src/components/jobs/job-tracker-client.tsx`) plus `tests/e2e/jobs.spec.ts`.
  - Updated `docs/plan.md` (Milestone 8 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `34/34` test files, `131/131` tests); `npm run build`: pass; `npm run test:e2e`: pass (`16 passed, 6 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 8 committed and pushed to `origin/development`; ready to start Milestone 9 (Hardening).

### 2026-12-06 19:45 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 7 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented pure-TS `src/lib/cv/cover-letter.ts` + `cover-letter.test.ts` and shared `<CoverLetterRenderer />` + `cover-letter-renderer.test.ts`.
  - Extended `src/lib/pdf/{cache,render}.ts` with `renderCoverLetterPdf()` and added signed `/render/cover-letter/[renderId]`.
  - Built `/api/v1/cover-letters*` CRUD & PDF routes and expanded MCP cover letter tools (`create_cover_letter`, `list_cover_letters`, `get_cover_letter`, `update_cover_letter`, `render_cover_letter_pdf`).
  - Built `/cover-letters` list & `/cover-letters/[coverLetterId]` two-pane live builder reusing `<DesignPanel />`, plus `tests/e2e/cover-letters.spec.ts`.
  - Updated `docs/plan.md` (Milestone 7 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `33/33` test files, `129/129` tests); `npm run build`: pass; `npm run test:e2e`: pass (`15 passed, 5 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 7 committed and pushed to `origin/development`; ready to start Milestone 8 (Job tracker).

### 2026-12-06 19:31 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 6 commit (pushed to `origin/development`)
- **Completed:**
  - Verified ZCode's `docx.ts`, added `serverExternalPackages` in `next.config.ts`, implemented `src/lib/import/pdf.ts` (`pdfjs-dist/legacy/build/pdf.mjs` with two-column reading order & `nameHint`) and `src/lib/import/index.ts`, plus `docx.test.ts` and `pdf.test.ts` (`33/33` import unit tests passing).
  - Implemented `import_job` queries in `src/lib/mcp/queries.ts` and authenticated `/api/v1/import` + `/api/v1/import/[importJobId]/confirm` routes.
  - Built `/import` upload/paste + warnings + editable three-pane review screen (`src/app/(app)/import/page.tsx`, `src/components/import/import-review-client.tsx`) and linked from nav & dashboard.
  - Added `tests/e2e/import.spec.ts`, updated `docs/plan.md` (Milestone 6 marked `done`), and synced `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `31/31` test files, `126/126` tests); `npm run build`: pass; `npm run test:e2e`: pass (`13 passed, 4 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 6 committed and pushed to `origin/development`; ready to start Milestone 7 (Cover letters).

### 2026-12-06 18:58 +06:00 — ZCode (GLM)

- **Branch / HEAD:** `development` @ `4ded98b` (Milestone 6 work uncommitted, not pushed)
- **Completed:** Milestone 6 parts 1–2 of 3: deterministic text parser (`src/lib/import/heuristics.ts`, `src/lib/import/text.ts`) with 29 passing unit tests; `mammoth` and `pdfjs-dist` installed; `src/lib/import/docx.ts` drafted.
- **Uncommitted:** `package.json`, `package-lock.json`, `src/lib/import/{heuristics,text,docx}.ts`, `src/lib/import/{heuristics,text}.test.ts`.
- **Checks run:** `tsc --noEmit` + `eslint src/lib/import`: pass (before `docx.ts` was added); `vitest run src/lib/import`: pass (29/29); `npm run check`, `npm run build`, `npm run test:e2e`: not run.
- **Stopped at:** about to probe `pdfjs-dist` 6.5.438 (no `legacy/` path) and write `src/lib/import/pdf.ts`.

### 2026-12-06 18:30 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 5 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented Milestone 5 Master CV and three-pane editor (`src/lib/cv/{diff,editor-helpers}.ts`, `/api/v1/{master-cv,versions}`, `src/components/editor/*`, `/try` guest editor + localStorage sign-up migration, `/master-cv`, upgraded `/versions/[versionId]`, `"New version from Master CV"` + delete controls on `/dashboard`).
  - Added `import "dotenv/config"` in `playwright.config.ts` so Playwright workers and Next.js share `.env` secrets.
  - Added unit tests (`diff.test.ts`, `editor-helpers.test.ts`) and Playwright E2E suite (`tests/e2e/editor.spec.ts`).
  - Updated `docs/plan.md` (Milestone 5 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `27/27` test files, `93/93` tests); `npm run build`: pass; `npm run test:e2e`: pass (`12 passed, 3 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 5 committed and pushed to `origin/development`; ready to start Milestone 6 (Import).

### 2026-12-06 18:15 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 4 commit (pushed to `origin/development`)
- **Completed:**
  - Fixed all 5 ESLint errors in ZCode's Milestone 4 core (`src/lib/mcp/tools.ts`, `src/lib/mcp/server.test.ts`) and resolved 4 bugs found on review (`mergeCvDocuments` entry append & empty-array preservation, `render_cv_pdf` template/style inheritance & cross-user ownership checks, `pdf_render` DB persistence on disk cache hits, and UUID validation on `DELETE /api/mcp-tokens`).
  - Added unit tests `src/lib/mcp/queries.test.ts`, `src/lib/mcp/snippets.test.ts`, and `src/lib/mcp/tailor-flow.test.ts` (scripted tailor flow over the real SDK handler).
  - Built Milestone 4 UI & routes: `/settings/mcp` (token management, scope presets, one-time reveal, client config snippets, audit log), upgraded `/dashboard` (summary metrics + AI-tailored badges), read-only `/versions/[versionId]` viewer with warnings/scores/`<CvPaginatedPreview />`, plus `/api/mcp-audit` and `/api/versions/[versionId]/pdf`.
  - Built `packages/easycv-mcp` stdio-to-HTTP bridge package with unit tests (`packages/easycv-mcp/src/bridge.test.ts`).
  - Added `tests/e2e/mcp.spec.ts` using `@modelcontextprotocol/client`.
  - Updated `docs/plan.md` (Milestone 4 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `25/25` test files, `88/88` tests); `npm run build`: pass; `npm run test:e2e`: pass (`10 passed, 2 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 4 committed and pushed to `origin/development`; ready to start Milestone 5 (Master CV and editor).

### 2026-12-06 15:44 +06:00 — ZCode (GLM)

- **Branch / HEAD:** `development` @ `584ea40` (Milestone 4 work uncommitted, handed off via `STATE.md`)
- **Completed:**
  - Switched the MCP dependency from legacy `@modelcontextprotocol/sdk` to v2 `@modelcontextprotocol/server` + `@modelcontextprotocol/client` (`2.4.0`, spec `2026-07-28`).
  - Wrote the MCP server core (`src/lib/mcp/*`), `POST /mcp`, `/api/mcp-tokens`, `/api/pdf/[cacheKey]`, and 31 unit/protocol tests.
- **Uncommitted:** Handed off to Antigravity and completed/committed in the session above.
- **Checks run:** `npm run typecheck`: pass; MCP Vitest suites: pass (31/31); `npm run lint`: 5 unused-symbol errors noted in handoff.
- **Stopped at:** Handed off Milestone 4 core for lint fixes, UI, stdio bridge, and E2E verification.

### 2026-12-06 14:25 +06:00 — Antigravity (`Gemini 4 Carbon`)

- **Branch / HEAD:** `development` @ `651ae42` (pushed to `origin/development`)
- **Completed:**
  - Completed Milestone 3 Rendering (`src/components/cv/*`, `src/lib/pdf/*`, `/render/cv/[renderId]`, golden 1-page/2-page PDF + ATS reading-order E2E suite).
- **Uncommitted:** None.
- **Checks run:** `npm run check`: pass (`16/16` files, `50/50` tests); `npm run build`: pass; `npm run test:e2e`: pass (`8 passed, 1 skipped`).
- **Stopped at:** Milestone 3 complete.

### 2026-12-06 13:43 +06:00 — Antigravity (`Gemini 4 Carbon`)

- **Branch / HEAD:** `development` @ `003e332` (pushed to `origin/development`)
- **Completed:**
  - Completed Milestone 2 CV domain core (`src/lib/cv/*`, 12 templates, 36 unit tests).
- **Uncommitted:** None.
- **Checks run:** `npm run check`: pass; `npm run test:e2e`: pass (`4 passed, 1 skipped`).
- **Stopped at:** Milestone 2 complete.

### 2026-12-06 07:00 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ `9964218` (pushed to `origin/development`)
- **Completed:**
  - Completed Milestone 1 Foundation (Next.js 15.5, Tailwind v4, shadcn/ui, Drizzle 14-table schema + `0000_flashy_alice.sql`, Docker Compose, Better Auth email/password, Vitest + architecture guards, Playwright E2E).
- **Uncommitted:** None.
- **Checks run:** `npm run db:generate`: pass; `npm run check`: pass; `npm run build`: pass; `npm run test:e2e`: 4 passed, 1 skipped.
- **Stopped at:** Milestone 1 complete.

### 2026-12-06 02:27 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ `46586e1` (merged to `main` via PR #1 `d601b1c`)
- **Completed:**
  - Completed Phase 0 FlowCV study with REA (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
- **Uncommitted:** None.
- **Checks run:** Verified `git ls-files research/` is empty.
- **Stopped at:** Phase 0 complete.

---

## Session Log Entry Template

Copy this block to the top of **Session Log** before ending a session:

```markdown
### YYYY-MM-DD HH:MM +06:00 — <Tool> (<Model>)
- **Branch / HEAD:** `development` @ `<short-sha>` (pushed / unpushed)
- **Completed:**
  - <bullet>
- **Uncommitted:** <none | list of files and their state>
- **Checks run:** <`npm run check`: pass/fail/skipped; `npm run test:e2e`: pass/fail/skipped>
- **Stopped at:** <exact file, test, or decision point for the next agent>
```

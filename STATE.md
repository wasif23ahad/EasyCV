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
| **Last Updated** | `2026-12-06 18:30 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Neon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 5 Master CV & Editor commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 5 commit) |
| **Active Milestone** | **Milestone 6: Import** (`not started` — **Milestones 0–5 are `done`**) |
| **Verification Status** | `npm run check` (`tsc` + `eslint` + 27 test files / 93 Vitest tests): PASS; `npm run build`: PASS; `npm run test:e2e`: PASS (12 passed, 3 DB-dependent auth/MCP/editor E2E tests skipped while Docker Postgres is offline) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`003e332`).
  - **Milestone 3 (`Rendering`)**: Done (`651ae42`).
  - **Milestone 4 (`MCP server`)**: Done (`f56b71f`, synced to `main`).
  - **Milestone 5 (`Master CV and editor`)**: Done:
    - Pure-TS editor helpers in `src/lib/cv/` (`diff.ts` + `diff.test.ts` with `diffCvAgainstMaster()` and `createVersionFromMasterDocument()`; `editor-helpers.ts` + `editor-helpers.test.ts` with 11-section defaults, starter CV, `reorderItems()`, and bounded Undo/Redo history stack).
    - Optimistic revision concurrency (`RevisionConflictError`, `expectedRevision` -> `409 Conflict`) and `deleteCvVersionRow()` added in `src/lib/mcp/queries.ts` and exposed via `/api/v1/master-cv`, `/api/v1/master-cv/pdf`, `/api/v1/versions`, and `/api/v1/versions/[versionId]`.
    - Modular three-pane editor in `src/components/editor/` (`section-forms.tsx` for basics + all 11 section types with entry drag-and-drop & provenance pills, `design-panel.tsx` for all 12 templates + 8 self-hosted SIL OFL fonts + typography/margins/accent/page-size controls, `diff-panel.tsx` with field-level before/after highlights & 1-click restore from Master CV, `cv-three-pane-editor.tsx` with debounced revision-checked autosave, conflict resolution banner, Undo/Redo + keyboard shortcuts, section drag-and-drop, zoomable `<CvPaginatedPreview />`, and PDF download).
    - Zero-account `/try` guest editor (`src/app/try/page.tsx` + `src/lib/editor/guest-draft.ts`) linked from `/` with automatic localStorage draft -> Master CV migration on `/sign-up?from=guest` (`src/components/auth/auth-form.tsx`).
    - Authenticated `/master-cv`, upgraded `/versions/[versionId]` editor, `"New version from Master CV"` + delete controls on `/dashboard` (`src/components/dashboard/new-version-button.tsx`), and `import "dotenv/config"` in `playwright.config.ts` so Playwright workers and Next.js share `.env` secrets.
    - Playwright E2E suite in `tests/e2e/editor.spec.ts` verifying guest 3-pane editing, undo/redo, reordering, design panel, localStorage reload persistence, sign-up handoff, `/api/v1/*` 401 guards, plus full live-DB migration/conflict/diff/PDF E2E when Postgres is running.
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures and REA helper scripts.

---

## Blockers & Open Decisions

1. **Docker Desktop / Postgres live smoke check (carry-over from Milestones 1, 4 & 5):**
   - Start Docker Desktop and run `docker compose up -d postgres && npm run db:migrate && npm run test:e2e` to run the 3 currently skipped live-DB E2E tests (Better Auth, MCP SDK tailor flow, and guest-to-Master-CV migration + 409 conflict + diff + PDF download) against real PostgreSQL.
2. **No code blockers for Milestone 6:** `src/lib/cv/schema.ts`, `src/lib/mcp/queries.ts` (`saveMasterCvDocument` merge/replace), `src/lib/pdf/inspect.ts`, and the `import_job` DB table are ready for PDF/DOCX/paste import parsing and the review screen.

---

## Next Actions

1. Begin **Milestone 6: Import** (`docs/plan.md` lines 221–225):
   - Build pure/Node deterministic parsers under `src/lib/import/` (`pdf.ts`, `docx.ts`, `text.ts`, `heuristics.ts`) mapping uploaded PDF/DOCX/pasted resume text into a `CvDocument` + extraction warnings (zero AI — deterministic rules only).
   - Add authenticated upload/parse/confirm REST routes persisting `import_job` records and merging/saving reviewed output into the user's Master CV (`saveMasterCvDocument`).
   - Build the `/import` UI with drag-and-drop file upload / text paste, parsed-field review & editing screen, warnings display, and `"Save to Master CV"` (merge or replace) action.
   - Add unit tests for all parsers/heuristics + Playwright E2E tests, verify `npm run check` and `npm run test:e2e`, update `docs/plan.md` & `STATE.md`, and push to `origin/development`.

---

## Session Log (Newest First)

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

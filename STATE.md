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
| **Last Updated** | `2026-12-06 14:25 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Carbon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 3 Rendering commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 3 commit) |
| **Active Milestone** | **Milestone 4: MCP server** (`not started` — **Milestones 0, 1, 2, and 3 are `done`**) |
| **Verification Status** | `npm run check` (`tsc` + `eslint` + 16 test files / 50 Vitest tests): PASS; `npm run build`: PASS; `npm run test:e2e`: PASS (8 passed, 1 DB-dependent auth E2E skipped while Docker Postgres is offline) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`003e332` / PR #5 `02e77da` — pure-TS `src/lib/cv/*` with 12 templates across 4 primitives, policy v1, validation, keywords, scoring, Markdown/plain-text rendering).
  - **Milestone 3 (`Rendering`)**: Done:
    - Self-hosted all 8 SIL OFL `@fontsource/*` font families (`inter`, `source-sans-3`, `ibm-plex-sans`, `plus-jakarta-sans`, `source-serif-4`, `libre-baskerville`, `merriweather`, `jetbrains-mono`) in `src/components/cv/cv-fonts.ts` + `src/app/layout.tsx`, with print `@media print` / `break-inside: avoid` rules in `src/app/globals.css`.
    - Shared CV React components in `src/components/cv/` (`inline-text.tsx`, `section-blocks.tsx`, `cv-theme.ts`, `cv-document-renderer.tsx`, `cv-paginated-preview.tsx`, `index.ts`, `cv-render.test.ts`) implementing all 4 layout primitives (`classic`, `header-two-column`, `sidebar-left`, `sidebar-right`) with DOM reading order preserved even on `sidebar-left`, XSS-safe inline formatting, off-screen block-height pagination without splitting entries, and `"View final PDF"` CTA.
    - Headless Chromium PDF pipeline in `src/lib/pdf/` (`token.ts`, `queue.ts`, `cache.ts`, `inspect.ts`, `render.ts`, `index.ts`, plus unit tests `token.test.ts`, `queue.test.ts`, `cache.test.ts`, `inspect.test.ts`) with 2-minute HMAC-SHA256 signed render tokens, concurrency-2 limiter, canonical SHA-256 cache (`storage/pdfs/`), Skia `/ToUnicode` CMap + content-stream text/page inspector, and chrome-less `/render/cv/[renderId]` route (`src/app/render/cv/[renderId]/page.tsx`).
    - Playwright golden PDF regression & paginated preview E2E suite in `tests/e2e/rendering.spec.ts` verifying 404 token rejection, 1-page (`classic-clean` & `harbor-rail`) and 2-page (`alder-serif`) page counts, cache hits, ATS text extraction reading order, and non-splitting live preview page frames.
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures and REA helper scripts.

---

## Blockers & Open Decisions

1. **Docker Desktop / Postgres live smoke check (carry-over from Milestone 1):**
   - Start Docker Desktop and run `docker compose up -d postgres && npm run db:migrate && npm run test:e2e` before or during Milestone 4 so live DB persistence tests (Better Auth + MCP token/version/audit tables) run against PostgreSQL.
2. **No code blockers for Milestone 4:** CV domain schemas, validation, scoring, Markdown/plain-text rendering, and `renderPdf()` are all ready to wire into `src/lib/mcp/` and `POST /mcp`.

---

## Next Actions

1. Begin **Milestone 4: MCP server** (`docs/plan.md` lines 199–208 & 250–331):
   - Install `@modelcontextprotocol/sdk` (restricted strictly to `src/lib/mcp/` and `src/app/mcp/` per `tests/architecture/boundaries.test.ts`).
   - Implement `ecv_` bearer token hashing (SHA-256), scope checks (`master:read|write`, `versions:read|write`, `cover_letters:read|write`, `jobs:read|write`, `pdf:read`), rate limiting, and audit logging.
   - Build `POST /mcp` stateless Streamable HTTP endpoint exposing scoped `tools/list`, all v1 tools, resource `easycv://policies/cv-writing`, and prompt `tailor-cv`.
   - Build token management UI, audit log UI, client config snippets, minimal dashboard with read-only CV version view, and `packages/easycv-mcp` stdio bridge package.
   - Add automated MCP SDK client E2E/integration tests (`docs/plan.md` line 352) and verify `npm run check` + `npm run test:e2e`.

---

## Session Log (Newest First)

### 2026-12-06 14:25 +06:00 — Antigravity (`Gemini 4 Carbon`)
- **Branch / HEAD:** `development` @ Milestone 3 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented `src/components/cv/*` (8 self-hosted SIL OFL `@fontsource` fonts, 4 layout primitives, 11 section renderers, `<CvPaginatedPreview />` block-height pagination + `"View final PDF"` CTA) and print CSS in `src/app/globals.css`.
  - Implemented `src/lib/pdf/*` (`renderPdf()`, concurrency-2 Playwright Chromium queue, SHA-256 content+template+style+rendererVersion disk cache, 2-minute HMAC token signing, and `inspectPdf()` CMap text/page-count inspector) + signed chrome-less `/render/cv/[renderId]` route.
  - Added 5 unit test suites (`token.test.ts`, `queue.test.ts`, `cache.test.ts`, `inspect.test.ts`, `cv-render.test.ts`) and Playwright golden PDF regression + preview pagination E2E suite (`tests/e2e/rendering.spec.ts`).
  - Updated `docs/plan.md` (Milestone 3 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `16/16` test files, `50/50` tests); `npm run build`: pass; `npm run test:e2e`: pass (`8 passed, 1 skipped` while Docker Postgres is offline).
- **Stopped at:** Milestone 3 committed and pushed to `origin/development`; ready to start Milestone 4 (MCP server).

### 2026-12-06 13:43 +06:00 — Antigravity (`Gemini 4 Carbon`)
- **Branch / HEAD:** `development` @ Milestone 2 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented complete pure-TS `src/lib/cv/` domain core: `schema.ts`, `policy.ts`, `keywords.ts`, `validate.ts`, `score.ts`, `render-text.ts`, `templates/{types,presets,index}.ts`, and `index.ts`.
  - Added 7 co-located Vitest unit test suites (`26` new domain tests; `36` total tests across `11` files).
  - Updated `docs/plan.md` (Milestone 2 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `11/11` test files, `36/36` tests); `npm run test:e2e`: pass (`4 passed, 1 skipped` while Postgres is offline).
- **Stopped at:** Milestone 2 committed and pushed to `origin/development`; ready to start Milestone 3 (Rendering).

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

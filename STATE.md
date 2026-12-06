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
| **Last Updated** | `2026-12-06 18:15 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Neon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 4 MCP server commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 4 commit) |
| **Active Milestone** | **Milestone 5: Master CV and editor** (`not started` — **Milestones 0, 1, 2, 3, and 4 are `done`**) |
| **Verification Status** | `npm run check` (`tsc` + `eslint` + 25 test files / 88 Vitest tests): PASS; `npm run build`: PASS; `npm run test:e2e`: PASS (10 passed, 2 DB-dependent auth/MCP SDK E2E tests skipped while Docker Postgres is offline) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`003e332`).
  - **Milestone 3 (`Rendering`)**: Done (`651ae42`).
  - **Milestone 4 (`MCP server`)**: Done (started by ZCode/GLM, reviewed, bug-fixed, finished, and verified by Antigravity):
    - **SDK line:** Uses official v2 packages `@modelcontextprotocol/server` (`^2.4.0`, dependency) and `@modelcontextprotocol/client` (`^2.4.0`, devDependency), targeting MCP spec `2026-07-28` with stateless legacy fallback for 2025-era clients. `tests/architecture/boundaries.test.ts` continues to enforce `@modelcontextprotocol/*` imports inside `src/lib/mcp/` and `src/app/mcp/` only.
    - **MCP Core (`src/lib/mcp/`):** `scopes.ts`, `tokens.ts` (`ecv_` + 32 random bytes, SHA-256 stored), `rate-limit.ts` (per-token-hash fixed window returning `429` + `Retry-After`), `audit.ts`, `schemas.ts`, `queries.ts` (all user-scoped DB access + fixed `mergeCvDocuments`), `snippets.ts` (ZCode/HTTP, Claude Desktop/stdio, Cursor, curl config builders), `tools.ts` (all 16 planned tools in deterministic order, ownership checks, template/style inheritance on `render_cv_pdf`), `server.ts` (bearer auth gate + per-request scoped `McpServer` factory + `easycv://policies/cv-writing` resource + `tailor-cv` prompt), and full unit tests (`scopes.test.ts`, `tokens.test.ts`, `rate-limit.test.ts`, `queries.test.ts`, `snippets.test.ts`, `tools.test.ts`, `server.test.ts`, `tailor-flow.test.ts`).
    - **HTTP Routes:** `POST /mcp` (`src/app/mcp/route.ts`, `405` on GET/DELETE), `/api/mcp-tokens` (`GET`/`POST`/`DELETE` with UUID validation), `/api/mcp-audit` (`GET`), `/api/pdf/[cacheKey]` (`GET`), and `/api/versions/[versionId]/pdf` (`GET`).
    - **UI:** Updated `src/app/(app)/layout.tsx` nav, upgraded `/dashboard` (`src/app/(app)/dashboard/page.tsx`) with account metrics and CV version cards (`Tailored via MCP` origin badge, warning badges, score summary), built `/settings/mcp` (`src/app/(app)/settings/mcp/page.tsx` + `src/components/mcp/mcp-settings-client.tsx`) with token creation/revocation, one-time token banner, tabbed client config snippets, and refreshable audit log table, and built read-only `/versions/[versionId]` (`src/app/(app)/versions/[versionId]/page.tsx`) with score cards, policy warnings banner, `<CvPaginatedPreview />`, and `"View final PDF"`.
    - **Stdio Bridge (`packages/easycv-mcp/`):** Zero-dependency Node ESM stdio-to-HTTP bridge (`bin/easycv-mcp.mjs`, `src/bridge.mjs`, `src/bridge.d.mts`, `src/bridge.test.ts`, `package.json`, `README.md`) forwarding `EASYCV_API_KEY` + `EASYCV_URL` to `POST /mcp`.
    - **E2E (`tests/e2e/mcp.spec.ts`):** Verifies `401`/`405` MCP HTTP protections and session guards unconditionally, plus a full official `@modelcontextprotocol/client` (`Client` + `StreamableHTTPClientTransport`) end-to-end tailor, scoping, UI, audit-log, and `429` rate-limit test whenever PostgreSQL is running.
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures and REA helper scripts.

---

## Blockers & Open Decisions

1. **Docker Desktop / Postgres live smoke check (carry-over from Milestones 1 & 4):**
   - Start Docker Desktop and run `docker compose up -d postgres && npm run db:migrate && npm run test:e2e` to execute the 2 currently skipped live-DB E2E tests (Better Auth sign-up/sign-in and full MCP SDK client + UI + audit log + rate-limit flow) against real PostgreSQL.
2. **No code blockers for Milestone 5:** Shared CV domain (`src/lib/cv/`), shared `<CvPaginatedPreview />` (`src/components/cv/`), PDF pipeline (`src/lib/pdf/`), and DB queries (`src/lib/mcp/queries.ts`) are all in place for the three-pane editor.

---

## Next Actions

1. Begin **Milestone 5: Master CV and editor** (`docs/plan.md` lines 209–220):
   - Build authenticated Master CV & CV version CRUD REST endpoints (with optimistic concurrency revision check) and guest draft localStorage -> sign-up migration flow.
   - Build the three-pane editor (section rail, entry editor with undo/redo and drag-and-drop reordering, live `<CvPaginatedPreview />` + Design panel for templates/fonts/margins/accent color).
   - Add `"New version from Master CV"`, field-level diff view against Master CV (`sourceEntryId` comparison), and one-click PDF download.
   - Add unit + Playwright E2E tests, verify `npm run check` and `npm run test:e2e`, update `docs/plan.md` and `STATE.md`, and push to `origin/development`.

---

## Session Log (Newest First)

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

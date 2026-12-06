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
| **Last Updated** | `2026-12-06 07:00 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Neon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 1 foundation commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 1 commit) |
| **Active Milestone** | **Milestone 2: CV domain core** (`not started` — **Milestone 1 is `done`**) |
| **Verification Status** | `npm run db:generate`: PASS; `npm run check` (`tsc` + `eslint` + 10 Vitest tests): PASS; `npm run build`: PASS; `npm run test:e2e`: 4 passed, 1 skipped (DB auth E2E skipped while Docker Postgres is stopped) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done.
    - Next.js 15.5 App Router + strict TypeScript + Tailwind CSS v4 + shadcn/ui primitives (`button`, `card`, `input`, `label`).
    - Drizzle ORM (`drizzle-orm` + `pg` + `drizzle-kit`) with all 14 planned tables in `src/lib/db/schema.ts` and generated SQL migration `drizzle/0000_flashy_alice.sql`.
    - `docker-compose.yml` (Postgres 16 + app) and standalone `Dockerfile` + `.dockerignore` + `.env.example`.
    - Better Auth email/password auth (`src/lib/auth/index.ts`, `src/lib/auth/client.ts`, `/api/auth/[...all]`, `/sign-in`, `/sign-up`, protected `/dashboard`) and `/api/health`.
    - Vitest (`vitest.config.ts`), architecture guards (`tests/architecture/no-ai.test.ts`, `tests/architecture/boundaries.test.ts`), schema/env unit tests, and Playwright E2E (`playwright.config.ts`, `tests/e2e/foundation.spec.ts`).
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures and REA helper scripts.

---

## Blockers & Open Decisions

1. **Docker Desktop was not running during Milestone 1 verification:**
   - `npm run db:migrate` was not executed against a live Postgres instance yet.
   - The 5th Playwright E2E test (`email/password sign-up, dashboard access, sign-out, and sign-in flow`) was skipped cleanly because `/api/health` returned `database: "unavailable"`.
   - Start Docker Desktop, run `docker compose up -d postgres`, then `npm run db:migrate`, then `npm run test:e2e` to exercise all 5 E2E tests including live Postgres auth.
2. **Optional project-local build skills (still awaiting user choice):** `vercel-react-best-practices`, `better-auth-best-practices`, `mcp-builder`, and optional `vercel-composition-patterns` (not installed yet).

---

## Next Actions

1. *(Optional, once Docker Desktop is running)* Run `docker compose up -d postgres`, `npm run db:migrate`, and `npm run test:e2e` to verify live database migrations and full Better Auth E2E roundtrip.
2. Begin **Milestone 2: CV domain core** (`src/lib/cv/` — pure TypeScript, zero Next/DB/Node/React imports):
   - `src/lib/cv/schema.ts`: Zod schema (`CvDocument`) + JSON Schema export, `id` and `sourceEntryId` provenance fields.
   - `src/lib/cv/policy.ts`: versioned CV writing policy v1 and scoring rubric (keyword match 30, relevant experience 25, impact 20, readability 15, ATS compliance 10).
   - `src/lib/cv/validate.ts`: deterministic policy & anti-fabrication checks.
   - `src/lib/cv/keywords.ts`: rule-based keyword extraction.
   - `src/lib/cv/score.ts`: deterministic keyword coverage, completeness, length, and ATS scoring.
   - `src/lib/cv/render-text.ts`: safe Markdown and plain-text rendering with proper escaping.
   - `src/lib/cv/templates/`: template registry (4 layout primitives + 12 original presets).
   - Full co-located Vitest unit tests (`*.test.ts`), `npm run check`, `npm run test:e2e`, commit, and push to `origin/development`.

---

## Session Log (Newest First)

### 2026-12-06 07:00 +06:00 — Antigravity (`Gemini 4 Neon`)
- **Branch / HEAD:** `development` @ Milestone 1 commit (pushed to `origin/development`)
- **Completed:**
  - Updated `AGENTS.md` to instruct coding agents to check and apply installed project/global skills where relevant.
  - Scaffolded Next.js 15.5 + strict TypeScript + Tailwind CSS v4 + shadcn/ui (`button`, `card`, `input`, `label`) + ESLint flat config.
  - Modeled all 14 PostgreSQL tables in `src/lib/db/schema.ts` and generated `drizzle/0000_flashy_alice.sql`.
  - Added `docker-compose.yml`, `Dockerfile`, `.dockerignore`, and `.env.example`.
  - Configured Better Auth email/password auth with Drizzle PG adapter (`src/lib/auth/*`, `/api/auth/[...all]`, `/sign-in`, `/sign-up`, protected `/dashboard`, `/api/health`).
  - Configured Vitest and Playwright; installed Playwright Chromium (`v1255`); added `tests/architecture/no-ai.test.ts`, `tests/architecture/boundaries.test.ts`, `src/lib/db/schema.test.ts`, `src/lib/env.test.ts`, and `tests/e2e/foundation.spec.ts`.
  - Updated `docs/plan.md` (Milestone 1 marked `done`) and `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run db:generate`: pass (14 tables); `npm run check`: pass (tsc + eslint + 4 test files / 10 tests); `npm run build`: pass; `npm run test:e2e`: 4 passed, 1 skipped (DB auth flow skipped while Docker Postgres is offline); `npm run db:migrate`: skipped (Docker Desktop daemon not running).
- **Stopped at:** Milestone 1 committed and pushed to `origin/development`; ready for live Postgres verification (once Docker Desktop is started) and Milestone 2 (`src/lib/cv/`).

### 2026-12-06 02:27 +06:00 — Antigravity (`Gemini 4 Neon`)
- **Branch / HEAD:** `development` @ `46586e1` (merged to `main` via PR #1 `d601b1c`)
- **Completed:**
  - Installed official REA skill globally (`morluto/rea@reverse-engineer-anything` -> `~/.agents/skills/reverse-engineer-anything`).
  - Captured FlowCV public & guest flows (`06`–`17`, `19`) and ran REA `analyze-web-bundle` (`18-web-bundle`).
  - Wrote clean-room `docs/research/flowcv-spec.md` and `docs/research/decisions.md`; marked Phase 0 `done` in `docs/plan.md`.
- **Uncommitted:** None.
- **Checks run:** Verified `git ls-files research/` is empty.
- **Stopped at:** Phase 0 complete and synced to `main` and `development`.

### 2026-12-06 00:49 +06:00 — ZAI (`ZCode`)
- **Branch / HEAD:** `development` @ `dbffcca` (pushed to `origin/development`)
- **Completed:**
  - Initialized repo planning and rules (`docs/plan.md`, `AGENTS.md`, `.gitignore`, `README.md`) and pushed `dbffcca`.
  - Verified Node requirement for REA (`rea-agents@7.0.0`) and started initial Phase 0 captures under `research/flowcv/`.
- **Uncommitted / Local-only:** Git-ignored `research/` artifacts and `.zcode/plans/`.
- **Stopped at:** Handed off to Antigravity for Phase 0 completion.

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

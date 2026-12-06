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
| **Last Updated** | `2026-12-06 13:43 +06:00` |
| **Last Active Agent** | Gemini Antigravity (`Gemini 4 Carbon`) |
| **Branch** | `development` |
| **HEAD Commit** | Milestone 2 CV domain core commit (see `git log -n 1` after push to `origin/development`) |
| **Uncommitted Changes** | None (working tree clean after Milestone 2 commit) |
| **Active Milestone** | **Milestone 3: Rendering** (`not started` — **Milestones 0, 1, and 2 are `done`**) |
| **Verification Status** | `npm run check` (`tsc` + `eslint` + 11 test files / 36 Vitest tests): PASS; `npm run test:e2e`: PASS (4 passed, 1 DB-dependent auth E2E skipped while Docker Postgres is offline) |

---

## Active Work & Local State

- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`src/lib/cv/` — 100% pure TypeScript, named exports only):
    - `src/lib/cv/schema.ts` + `schema.test.ts`: `CvDocument` Zod schema (all 11 section types, `id` + `sourceEntryId` provenance, safe URL validation, `cvStyleOverridesSchema`) + native Draft 2020-12 JSON Schema (`getCvDocumentJsonSchema`).
    - `src/lib/cv/policy.ts` + `policy.test.ts`: Policy v1 (`1.0.0`), constraints, 5-dimension rubric (`30/25/20/15/10`), `combineRubricScores()`, and `renderPolicyMarkdown()`.
    - `src/lib/cv/keywords.ts` + `keywords.test.ts`: Section-aware deterministic JD keyword extractor (`analyzeJobDescription`, `extractKeywords`) + alias-aware CV matcher (`matchKeywordsAgainstCv`).
    - `src/lib/cv/validate.ts` + `validate.test.ts`: Deterministic policy & anti-fabrication checks (schema, duplicate IDs, `sourceEntryId` lookup, immutable employer/role/degree/date checks, numeric/percentage verification, banned phrases, weak passive leads, first-person pronoun detection with Roman-numeral title awareness, raw HTML detection, length limits).
    - `src/lib/cv/score.ts` + `score.test.ts`: Deterministic CV scorer (`scoreCv`) computing keyword coverage, completeness, length/pacing, and ATS compliance.
    - `src/lib/cv/render-text.ts` + `render-text.test.ts`: Safe HTML/Markdown escaping, inline formatting parser (`**bold**`, `*italic*`, safe links), `renderCvToMarkdown()`, and `renderCvToPlainText()`.
    - `src/lib/cv/templates/` (`types.ts`, `presets.ts`, `index.ts`, `templates.test.ts`): 4 layout primitives (`classic`, `header-two-column`, `sidebar-left`, `sidebar-right`), 8 registered SIL OFL `@fontsource` font definitions, and 12 original EasyCV presets (with sidebar layouts flagged `"modern-only"`).
    - `src/lib/cv/index.ts`: Barrel export.
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures and REA helper scripts.

---

## Blockers & Open Decisions

1. **Docker Desktop / Postgres live smoke check (carry-over from Milestone 1):**
   - Start Docker Desktop and run `docker compose up -d postgres && npm run db:migrate && npm run test:e2e` whenever convenient to verify live Postgres migrations and the 5th Better Auth E2E test.
2. **No blockers for Milestone 3:** All CV domain types, style overrides, inline formatting segments, and 12 template presets are ready for `src/components/cv/` and `src/lib/pdf/`.

---

## Next Actions

1. Begin **Milestone 3: Rendering**:
   - Install the 8 SIL OFL `@fontsource/*` packages referenced in `src/lib/cv/templates/types.ts`.
   - Build `src/components/cv/` shared React renderers (4 layout primitives + 11 section renderers + inline formatting renderer using `parseInlineFormatting`, shared identically across live preview, `/render`, and PDF).
   - Add print CSS (`@page`, A4/Letter sizing, entry `break-inside: avoid`) and paginated live preview (`PreviewPages` block height measurement).
   - Build `src/lib/pdf/` (`renderPdf()`, concurrency-2 Playwright Chromium queue, content+template+style+renderer hash cache) and signed chrome-less `/render/cv/[renderId]` route.
   - Add PDF golden/regression test (page count + extracted text reading order & contact details).
   - Run `npm run check` and `npm run test:e2e`, update `docs/plan.md` & `STATE.md`, commit, and push to `origin/development`.

---

## Session Log (Newest First)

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

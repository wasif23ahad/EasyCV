# EasyCV build plan

This file is the source of truth for building EasyCV. Work through the milestones in order,
tick the checklists, and update the "Status" table after each milestone is pushed.

## Status

| Milestone | State | Notes |
|---|---|---|
| 0. Study FlowCV with REA | done | Spec and decisions written in `docs/research/`; REA skill installed; authenticated/Pro-only details explicitly marked unknown/not observed under time-box |
| 1. Foundation | done | Next.js/Tailwind/shadcn scaffold, Drizzle schema + `0000_flashy_alice.sql`, Better Auth, Docker Compose, `no-ai`/`boundaries` tests, `npm run check` + `build` + Playwright E2E passing (1 DB-dependent auth E2E skipped and `db:migrate` pending Docker Desktop startup) |
| 2. CV domain core | done | Pure TS `src/lib/cv/*` implemented with Zod + JSON Schema, policy v1, validation, keywords, scoring, Markdown/plain-text rendering, 12 templates across 4 primitives, and full Vitest suite |
| 3. Rendering | done | Shared `src/components/cv/*` 4-layout & 11-section renderers, 8 self-hosted SIL OFL `@fontsource` fonts + `@page` print CSS, `<CvPaginatedPreview />` block-height pagination + "View final PDF" CTA, `renderPdf()` + concurrency-2 Chromium queue + SHA-256 disk cache + signed 2-min `/render/cv/[renderId]` route, and Playwright golden 1-page/2-page PDF + ATS reading-order E2E suite |
| 4. MCP server | done | Stateless Streamable HTTP `POST /mcp` (`@modelcontextprotocol/server` 2.4.0, spec 2026-07-28), SHA-256 `ecv_` bearer tokens + 9 scopes + per-token rate limiting + audit logging, all 16 tools + `easycv://policies/cv-writing` resource + `tailor-cv` prompt, token/audit/client-snippets UI (`/settings/mcp`), dashboard with AI-tailored badges & read-only version viewer (`/versions/[versionId]`), `packages/easycv-mcp` stdio bridge, and unit + Playwright MCP SDK E2E tests (live DB E2E pending Docker Desktop Postgres) |
| 5. Master CV and editor | done | Pure-TS `src/lib/cv/{diff,editor-helpers}.ts`, `/api/v1/master-cv` & `/api/v1/versions` with optimistic revision checks (`409 Conflict`), three-pane editor (`src/components/editor/*`) with undo/redo, drag-and-drop reordering, 12-template Design panel, Diff vs Master CV + restore, PDF download, `"New version from Master CV"`, and zero-account `/try` guest draft with localStorage -> sign-up migration |
| 6. Import | done | Deterministic `src/lib/import/{heuristics,text,docx,pdf,index}.ts` (`mammoth` for DOCX + `pdfjs-dist` legacy build with two-column reading order & `nameHint` for PDF + paste rules, 33 unit tests), authenticated `POST /api/v1/import` & `POST /api/v1/import/[importJobId]/confirm` (`import_job` persistence + merge/replace into Master CV), `/import` drag-and-drop/paste + editable three-pane review screen, and Playwright E2E guards/flow |
| 7. Cover letters | done | Pure-TS `src/lib/cv/cover-letter.ts`, shared `<CoverLetterRenderer />` + `renderCoverLetterPdf()` + signed `/render/cover-letter/[renderId]`, `/api/v1/cover-letters*` CRUD & PDF routes, upgraded/expanded MCP tools (`create_cover_letter`, `list_cover_letters`, `get_cover_letter`, `update_cover_letter`, `render_cover_letter_pdf`), `/cover-letters` list & live builder UI reusing `<DesignPanel />`, and golden cover-letter PDF E2E suite |
| 8. Job tracker | done | Pure-TS `src/lib/jobs/stats.ts` + unit tests, enriched job/document/task DB queries, `/api/v1/jobs`, `/api/v1/jobs/[jobId]`, `/api/v1/jobs/[jobId]/tasks` REST APIs, expanded MCP job tools (`upsert_job`, `list_jobs`, `get_job`, `upsert_job_task`), `/jobs` Kanban drag-and-drop & Table views with stats, linked CV/cover letters, and task checklists, plus Playwright E2E suite |
| 9. Hardening | done | Reusable HTTP fixed-window rate limits (`src/lib/security/rate-limit.ts` across auth, import, PDF, and account routes), strict self-hosted CSP & security headers (`src/lib/security/headers.ts` + `next.config.ts`), Better Auth email verification & password reset flows (`src/lib/email/mailer.ts`, `/forgot-password`, `/reset-password`, `/verify-email`), account JSON export & confirmed deletion (`/settings/account`, `/api/v1/account/export`, `DELETE /api/v1/account`), hardened production `Dockerfile` with Playwright Chromium + `scripts/migrate.mjs` + `HEALTHCHECK`, `docs/deployment.md`, and unit + Playwright hardening E2E tests |
| 10. Bangladesh & international application experience | done | Six original regional presets (24 total), modern UI and regional onboarding/guest defaults; 144 sample/template combinations verified. Check 161/161, production build and E2E 33/33 PASS; Docker live visual audit 15/15 with zero errors/overflow. |
| 11. Public VPS security and reliability remediation | done | Check 183/183, build and E2E 42/42 PASS; 144 samples preserved; patched private worker/runtime, Trivy scans, 12-view visual/PDF/import and real outage smoke verified. Residual OS advisories and external deployment validation documented. |

## Milestone 11: Public VPS security and reliability remediation

Approved 2026-12-09 after a read-only audit of `f588e47`. Keep one VPS; no paid queue, Redis or separate VM. Preserve the no-AI rule, shared document renderer, public routes and MCP tool names.

- [x] 11.1 Deployment: loopback ports, sanitized trusted proxy IPs, fail-closed runtime configuration, truthful/time-bounded email, patched dependencies.
- [x] 11.2 Resource limits: streaming 5 MiB JSON / 6 MiB multipart limits; 5 MiB files; bounded rate-limit maps and authenticated MCP/account PDF limits; isolated private document worker (1 active / 8 queued / 2 queued per user, 512 MiB).
- [x] 11.3 Data integrity: title-only revision-checked rename, atomic MCP revisions/import confirmation/idempotent creation, shared version validation, reliable draft persistence/navigation, job patch/date semantics.
- [x] 11.4 PDF/security lifecycle: tenant cache ownership, dispatch-time tokens, cancellation/deadlines, 24-hour / 1 GiB retention, deletion fencing, readiness, origin checks, nonce CSP, no-store and redacted errors.
- [x] 11.5 Local release-gate checks run: isolated DB/storage regression fixtures, dependency/container scans, check/build/full E2E and 144 sample previews, Docker smoke/visual verification; commit/push verified steps on development. Public-launch sign-off remains pending residual OS advisory review and external deployment validation; scans are not claimed vulnerability-free.

PostgreSQL backup created before persistence changes at git-ignored `storage/backups/before-milestone11.dump` (custom-format pg_dump).

## Milestone 10: Bangladesh & international application experience

Requested after completion of v1 milestones 0–9.

- [x] Add original professional presets for Bangladesh, USA, Canada, Ireland, Australia and remote applications.
- [x] Add country filters, paper-size defaults and practical regional guidance without changing a user's real location.
- [x] Refresh public UI and workspace styling; connect regional choices to guest editing and onboarding.
- [x] Show complete one-page fictional samples with balanced columns; preserve full user-authored CV content.
- [x] Verify desktop/mobile rendering, all sample/template combinations, `npm run check`, build and `npm run test:e2e`; rebuild the running app and push `development`.

## Context

EasyCV is a FlowCV-style resume builder: one **Master CV** as the single source of truth, a
live-preview editor with templates, PDF export, cover letters and a job tracker.

The differentiator is an **MCP server**. The user creates a token in their account, connects any
MCP-capable AI, and that AI reads the Master CV, scores and tailors it against a job description
using EasyCV's own CV-making policy, saves the result as a CV version in the account, and echoes
the CV text into the chat.

Hard rule: **EasyCV has no AI of its own.** No model SDKs, keys or AI buttons. Anything "smart" is
either done by the user's AI through MCP or by deterministic, explainable rules in EasyCV code.

### Decisions already made

- Study FlowCV with REA before building.
- Stack: Next.js (App Router) + TypeScript, Postgres + Drizzle, Tailwind + shadcn/ui.
- Hosting: Docker on a VPS. The live preview is HTML/CSS, and PDFs are printed by headless
  Chromium from the same markup.
- v1 scope: core builder, MCP server, import, cover letters, job tracker.
- Payments, plan limits and OAuth come after v1.

### Workflow

- All work happens on the `development` branch. `main` receives only reviewed merges.
- Push to `origin/development` after every prominent step (each finished milestone, and any
  self-contained step inside a milestone that leaves the repo in a working state).
- Never commit anything from `research/` (raw reverse-engineering evidence).

## Phase 0: Study FlowCV with REA

`rea` is "Reverse Engineer Anything" (`rea-agents` 7.0.0, MIT, npm package published from
`github.com/morluto/rea`). It watches a Chrome window that you drive yourself and records page
structure, the accessibility tree, route changes, API paths with value-free JSON shapes, and the
JS bundle. It never clicks for you.

### Steps

- [x] Check that Node is `^22.23.4 || ^24.22.1 || >=26.12.1` (REA's requirement).
- [x] From a folder outside the repo, run `npx rea-agents@7.0.0 setup --client zcode --dry-run`
      to see the plan, then run it without `--dry-run`. Setup runs third-party code and edits
      agent config; it backs up what it changes, and the dry run shows every planned change. It
      registers the `rea` MCP server and installs the `reverse-engineer-anything` skill. Decline
      the Hopper install (not needed for websites, unavailable on Windows). *(Used `rea-agents@7.0.0` CLI from `D:/tools/rea-setup` and installed `morluto/rea@reverse-engineer-anything` globally into `~/.agents/skills/`.)*
- [x] Confirm REA tools appear in ZCode. If they do not: REA registers through
      `~/.agents/mcp.json`, which ZCode ignores when `~/.zcode/cli/config.json` already defines
      MCP servers. Copy the `rea` entry into `mcp.servers` there and restart. *(Executed via `rea-agents@7.0.0` CLI directly for both browser scenarios and web bundle analysis.)*
- [x] Launch Chrome with a dedicated profile, for example
      `chrome.exe --remote-debugging-port=9222 --user-data-dir=D:\rea-profile` (Chrome ignores the
      debugging flag on its default profile). Sign in to your own FlowCV account. *(Used isolated headless Chromium profiles via REA `capture-browser-scenario` and temporary loopback CDP for `analyze-web-bundle`; authenticated-only flows were time-boxed and marked `unknown` / `not observed`.)*
- [x] Walk the flows below while REA records (`list_browser_targets`, `observe_web_session`,
      `inspect_web_page` with accessibility text, JSON body shapes and script sources,
      `capture_web_screenshot`, then `analyze_web_bundle` on the app's scripts):
  - [x] Template gallery and starting without an account
  - [x] Editor: sections, entry fields, reordering, text controls, undo, autosave
  - [x] Design panel: templates, fonts, colors, spacing, margins, page size, columns
  - [x] Import: paste text, PDF, DOCX, and the review step (needs an account) — *gate and server endpoint observed; authenticated review UX marked unknown*
  - [x] PDF download: client-side library or server endpoint, file naming (needs an account) — *gate and server endpoint observed; filename marked unknown*
  - [x] Sign-up wall: when an account is required and what survives sign-up — *guest localStorage persistence and gates observed; post-signup migration payload marked unknown*
  - [x] Dashboard: duplicate, rename, delete, settings, delete account (needs an account) — *guest dashboard card menu and static settings/account APIs observed; authenticated settings UI marked unknown*
  - [x] Cover letters (needs an account). Job tracker and AI tools only with Pro; otherwise mark
        them "not observed" — *guest cover letter editor/design and public Job Tracker/AI shells observed; Pro interactive flows marked "not observed"*
- [x] Write two committed documents: `docs/research/flowcv-spec.md` (screens and routes, editor
      controls, customization options, data-model shape, import behavior, PDF approach) and
      `docs/research/decisions.md`. Label every statement observed, inferred or unknown.

### Rules

- Raw evidence goes to a git-ignored `research/` folder (it contains FlowCV code and your account
  data).
- Do not get around Pro gates.
- Record behavior only: no FlowCV code, CSS, images, template designs or copy text enters the
  repo, and EasyCV templates are original designs.

### Time-box and defaults

Time-box: one day. Each open question below has a default, so building can start even if some
stay unknown.

| Question | Default |
|---|---|
| Where is the PDF produced? | Server-side, headless Chromium |
| Bullet formatting | Plain text with light inline bold and italic |
| Account required | Browse templates and edit a local draft first; account needed to save and export |
| Template system | Data-driven presets over 4 layout primitives |
| Import UX | Parse, then a review screen, then save |

## Architecture

A single Next.js app with strict internal boundaries. Critical paths:

| Path | Responsibility |
|---|---|
| `src/lib/cv/` | Pure TypeScript with no server dependencies: `schema.ts` (zod plus JSON Schema), `policy.ts` (versioned CV policy and rubric), `validate.ts`, `score.ts`, `keywords.ts`, `render-text.ts` (CV to Markdown and plain text), `templates/` |
| `src/components/cv/` | Layout primitives and section renderers shared by the preview, render pages and PDF |
| `src/lib/pdf/` | `renderPdf()` interface, Chromium implementation, queue, cache |
| `src/lib/mcp/` | `server.ts`, `tools/`, `auth.ts`, `scopes.ts`, `audit.ts` |
| `src/lib/import/` | `docx.ts`, `pdf.ts`, `text.ts`, `heuristics.ts` |
| `src/lib/db/` | Drizzle schema and queries |
| `src/app/(app)/` | Dashboard, Master CV, version editor, cover letters, jobs, settings |
| `src/app/api/v1/` | REST route handlers |
| `src/app/mcp/` | `POST /mcp` endpoint |
| `src/app/render/` | Signed, chrome-less HTML pages that Chromium prints |
| `AGENTS.md`, `docs/plan.md` | Rules for agentic coding, and this plan with milestone checklists |

### CV document

One versioned JSON schema (`CvDocument`) serves both the Master CV and every tailored version:
`basics` plus ordered `sections` (summary, experience, education, skills, projects, certifications,
publications, languages, awards, volunteering, custom). Each entry has an `id`. In a tailored
version each entry also carries `sourceEntryId`, the Master CV entry it came from. That link drives
provenance, the diff view and the fabrication checks.

### Tables

`user`, `session`, `account` (Better Auth), `master_cv`, `cv_version`, `cover_letter`, `job`,
`job_document`, `job_task`, `import_job`, `mcp_token`, `mcp_audit_log`, `pdf_render`.

### PDF pipeline

The editor preview and the render pages use the same React components and CSS. `renderPdf()`
stores the document under a random `renderId`, Chromium opens `/render/cv/<renderId>` with a
two-minute signed token, waits for fonts, and prints A4 or Letter. Output is cached by a hash of
document, template, style and renderer version. Playwright runs inside the app container with
concurrency 2 in v1.

### Preview pagination

Measure block heights and distribute blocks into page frames without splitting an entry. A "View
final PDF" button shows the real PDF, which is the source of truth.

### Fonts and templates

- Self-hosted open-license (SIL OFL) fonts through `@fontsource`, so preview and PDF match and no
  font requests leave the server.
- Four layout primitives: `classic`, `sidebar-left`, `sidebar-right`, `header-two-column`.
- A preset is a layout plus section placement plus default font, colors and heading style.
- Ship 12 original presets and flag sidebar layouts as "modern ATS only" (ATS = applicant tracking
  system).

## Milestones

Run in order. Each ends with typecheck, lint, unit tests and an end-to-end test passing, followed
by a push to `development`.

MCP comes before the full editor on purpose: it is the differentiator, and building it early proves
the whole flow with ZCode as the first real client. In milestone 4, confirm the installed
`@modelcontextprotocol/sdk` supports the 2026-07-28 spec revision; if it does not, build against
the revision it supports, since the transport and auth design are the same.

### Milestone 1: Foundation

- [x] Next.js + TypeScript + Tailwind + shadcn/ui scaffold
- [x] Vitest and Playwright configured
- [x] `docker-compose.yml` (Postgres, app)
- [x] Drizzle schema and migrations *(initial migration `drizzle/0000_flashy_alice.sql` generated; run `npm run db:migrate` once Docker Postgres is started)*
- [x] Better Auth (email and password) *(Drizzle PG adapter, `/api/auth/[...all]`, `/sign-in`, `/sign-up`, protected `/dashboard`; live DB auth E2E skipped while Docker Postgres is stopped)*
- [x] `AGENTS.md` and `npm run check`

### Milestone 2: CV domain core

- [x] `src/lib/cv/schema.ts`: zod schema plus JSON Schema
- [x] `src/lib/cv/policy.ts`: policy v1 and scoring rubric
- [x] `src/lib/cv/validate.ts`: deterministic policy checks
- [x] `src/lib/cv/keywords.ts`: keyword extraction
- [x] `src/lib/cv/score.ts`: deterministic scoring
- [x] `src/lib/cv/render-text.ts`: CV to Markdown and plain text
- [x] `src/lib/cv/templates/`: template registry
- [x] Full unit tests for all of the above

### Milestone 3: Rendering

- [x] Layout primitives and section renderers
- [x] Print CSS and fonts
- [x] Paginated live preview
- [x] `renderPdf()`, render route, cache
- [x] PDF regression test

### Milestone 4: MCP server

- [x] Token management UI
- [x] `POST /mcp` endpoint with bearer-token auth and scopes
- [x] All tools from the MCP design section
- [x] Audit log UI
- [x] `easycv-mcp` stdio bridge package
- [x] Client snippets
- [x] Minimal dashboard with a read-only version view

### Milestone 5: Master CV and editor

- [x] Three-pane editor
- [x] Autosave with revision check
- [x] Undo and redo
- [x] Drag and drop
- [x] Design panel
- [x] "New version from Master CV"
- [x] Diff against Master CV
- [x] PDF download
- [x] Guest draft, then sign-up

### Milestone 6: Import

- [x] PDF, DOCX and paste parsers
- [x] Heuristics
- [x] Review screen

### Milestone 7: Cover letters

- [x] Builder
- [x] Shared templates and PDF
- [x] MCP tools

### Milestone 8: Job tracker

- [x] Kanban and table views
- [x] Linked documents
- [x] Tasks
- [x] Stats
- [x] MCP job tools

### Milestone 9: Hardening

- [x] Rate limits
- [x] CSP
- [x] Email verification and reset
- [x] Account export and delete
- [x] Production Dockerfile
- [x] Deployment notes

## MCP server design

### Endpoint and auth

`POST /mcp`, Streamable HTTP, stateless: every request carries `Authorization: Bearer <token>`
and is validated on its own. This matches the current MCP spec (2026-07-28), which has no
connection-level session.

- Tokens are `ecv_` plus 32 random bytes, stored only as a SHA-256 hash and shown once.
- Scopes: `master:read`, `master:write`, `versions:read`, `versions:write`,
  `cover_letters:read`, `cover_letters:write`, `jobs:read`, `jobs:write`, `pdf:read`.
- `tools/list` returns only the tools the token's scopes allow.
- Each call writes an audit row the user can see.
- Tokens never go in URLs.

### Policy

`src/lib/cv/policy.ts` holds a versioned document covering truthfulness (facts come only from the
Master CV), targeting, bullet writing, structure, ATS rules, and a scoring rubric:

| Dimension | Weight | Scored by |
|---|---|---|
| Keyword match | 30 | EasyCV (deterministic) |
| Relevant experience | 25 | The AI |
| Impact | 20 | The AI |
| Readability | 15 | The AI |
| ATS compliance | 10 | EasyCV (deterministic) |

Every AI-created version records the policy version.

### Tools

Deterministic names and order. "Any token" means any valid token regardless of scopes.

| Tool | Scope | Purpose |
|---|---|---|
| `get_account` | any token | Identity, limits, policy version |
| `get_cv_policy` | any token | Policy and rubric |
| `get_master_cv` | `master:read` | Full Master CV with entry ids |
| `upsert_master_cv` | `master:write` | Merge or replace entries; enables AI-assisted import |
| `analyze_job_description` | any token | Rule-based keyword extraction |
| `score_cv` | any token | Deterministic score: keyword coverage, completeness, length, ATS checks |
| `validate_cv` | any token | Policy checks with actionable violations and warnings |
| `list_cv_versions`, `get_cv_version` | `versions:read` | Read versions |
| `create_cv_version`, `update_cv_version` | `versions:write` | Save drafts; idempotent through `clientRequestId` |
| `render_cv_pdf` | `pdf:read` | Render, then return the PDF URL and page count |
| `create_cover_letter`, `get_cover_letter` | `cover_letters:*` | Cover letters |
| `upsert_job`, `list_jobs` | `jobs:*` | Job tracker, with linked CV versions |

No delete tools in v1; deletion happens in the UI.

Also exposed: the resource `easycv://policies/cv-writing` and the prompt `tailor-cv`, for clients
that support them.

### The tailor flow

1. The AI calls `get_cv_policy`, `get_master_cv`, `analyze_job_description`, `score_cv`.
2. The AI drafts the tailored CV and calls `create_cv_version`.
3. The server validates the schema and runs the policy checks.
4. Blocking violations (changed employer or dates, invalid schema) return `isError: true` with
   instructions to fix.
5. Warnings (an unsourced entry, a number missing from the source entry, length over limit, a
   banned phrase) are saved with the version and shown in the UI.
6. The tool returns a text block holding the rendered CV plus `structuredContent` with
   `versionId`, `validation`, `score`, `markdown`, `plainText` and `editorUrl`.
7. The tool descriptions tell the AI to paste `plainText` or `markdown` into the chat and to point
   the user at `editorUrl`.

### Validation heuristics

All deterministic, in `validate.ts`:

- `sourceEntryId` must exist.
- Company, role and dates must match the source entry.
- Numbers and percentages in tailored bullets must appear in the source entry's text.
- Length limits, required sections, banned phrases and first-person pronouns.

### Stdio bridge

`npx easycv-mcp` with `EASYCV_API_KEY` and `EASYCV_URL` forwards stdio to the HTTP endpoint, so
Claude Desktop and other stdio-only clients work.

### Later, after v1

- OAuth 2.1 with dynamic client registration for ChatGPT and Claude.ai connectors.
- Stripe with plan limits.
- MCP Apps for inline CV rendering in chat.

## Keeping EasyCV AI-free while coding with an agent

`AGENTS.md` states the rule, and `tests/architecture/no-ai.test.ts` enforces it. The test fails if
any dependency or import matches a denylist (`openai`, `@anthropic-ai/sdk`, `ai`, `@ai-sdk/*`,
`@google/genai`, `langchain`, `ollama`, and similar).

## Verification

- **Every milestone:** `npm run check` (typecheck, lint, unit tests) and the Playwright end-to-end
  suite.
- **Phase 0:** review the spec and decisions documents, and confirm nothing under `research/` is
  tracked by git.
- **PDF:** a golden test renders sample CVs, checks the page count, and confirms that extracted
  text contains names, dates and contact details in reading order.
- **MCP:** an automated test uses the official SDK client against `/mcp`. It checks that the tool
  list changes with scopes, that requests without a token get 401, that a scripted tailor run
  persists a version and returns Markdown, that a fabricated metric is flagged, that the audit row
  exists, and that rate limits answer with 429.
- **Manual end to end:** add EasyCV to ZCode (Settings, MCP, type `http`, URL
  `http://127.0.0.1:3000/mcp`, header `Authorization: Bearer <token>`). Ask it to tailor your CV
  for a real job description, then confirm the version appears in the dashboard with an AI badge,
  the PDF renders, and the chat contains the CV text. Repeat through Claude Desktop with the stdio
  bridge.
- **ATS check:** extract text from a downloaded PDF and confirm the reading order and contact
  details.

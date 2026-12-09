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
| **Last Updated** | `2026-12-09 +06:00` |
| **Last Active Agent** | Codex |
| **Branch** | `development` |
| **HEAD Commit** | 9a68078 deployment checkpoint; see git log for subsequent verified checkpoints |
| **Uncommitted Changes** | Milestone 11.2 resource isolation checkpoint; no unrelated changes |
| **Active Milestone** | 11: public VPS security and reliability remediation |
| **Verification Status** | Check PASS 44 files / 171 tests; build PASS; resource checkpoint E2E result recorded below. Running Docker still uses Milestone 10 until final rebuild. |

---

## Active Work & Local State

- **Current session:** 11.1 pushed as 9a68078. 11.2 implemented: bounded streaming wrappers on REST/MCP, 10,000-entry maps, pre-lookup MCP IP throttling, shared account PDF limits, private credential-only worker (no DB/auth secret), one active/eight queued/two per owner, cancellation and wait/execution deadlines, DOCX real expansion and extracted-text limits. Check PASS 44 files/171 tests; production build PASS. Full E2E first run 32/33: old invalid-token assertion expected per-token allocation; updated to test the new IP throttle. Full 34-test suite (new worker authentication/failure recovery) currently running. npm audit zero. Worker Docker smoke pending final release gate. PostgreSQL backup remains ignored storage/backups/before-milestone11.dump; test DB/storage isolated. Next: finish 11.2 E2E and commit/push; then integrity fixes (11.3), lifecycle/security (11.4).
- **Completed:**
  - **Phase 0 (`Study FlowCV with REA`)**: Done (`docs/research/flowcv-spec.md`, `docs/research/decisions.md`).
  - **Milestone 1 (`Foundation`)**: Done (`9964218`).
  - **Milestone 2 (`CV domain core`)**: Done (`003e332`).
  - **Milestone 3 (`Rendering`)**: Done (`651ae42`).
  - **Milestone 4 (`MCP server`)**: Done (`f56b71f`, synced to `main`).
  - **Milestone 5 (`Master CV and editor`)**: Done (`4ded98b`).
  - **Milestone 6 (`Import`)**: Done (`1a5e45f`).
  - **Milestone 7 (`Cover letters`)**: Done (`fbba0cb`).
  - **Milestone 8 (`Job tracker`)**: Done (`e90792e`).
  - **Milestone 9 (`Hardening`)**: Done:
    - **Rate limits (`src/lib/security/rate-limit.ts` + `rate-limit.test.ts`):** Bounded `globalThis`-backed fixed-window HTTP rate limiter (`429` + `Retry-After` + `X-RateLimit-*`) wired into `POST /api/auth/[...all]` (30/min/IP), `GET`/`POST /api/v1/import` (20/min/user), PDF routes `/api/v1/master-cv/pdf`, `/api/versions/[versionId]/pdf`, `/api/v1/cover-letters/[coverLetterId]/pdf` (30/min/user), `GET /api/v1/account/export` (10/min/user), and `DELETE /api/v1/account` (5/min/user), alongside existing `POST /mcp` token rate limiting.
    - **CSP & Security Headers (`src/lib/security/headers.ts` + `headers.test.ts` + `next.config.ts`):** Self-hosted strict CSP (`default-src 'self'`, `font-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (prod), and `poweredByHeader: false`.
    - **Email Verification & Password Reset (`src/lib/env.ts`, `src/lib/email/mailer.ts` + `mailer.test.ts`, `src/lib/auth/{index,client}.ts`):** Zero-dependency pluggable mailer (`EMAIL_WEBHOOK_URL` JSON relay or structured dev stdout fallback), Better Auth verification & reset hooks (`REQUIRE_EMAIL_VERIFICATION` defaults `false` in dev), `"Forgot password?"` link on sign-in, and `/forgot-password`, `/reset-password`, `/verify-email` pages.
    - **Account Export & Delete:** Added `getAccountProfile`, `exportUserAccountData` (excludes password hashes, session tokens, and `mcp_token.tokenHash`), and `deleteUserAccount` (cascades all user rows + cleans up `verification` rows & cached PDF files via `deleteCachedPdfByKey`) in `src/lib/mcp/queries.ts`; added `GET /api/v1/account/export`, `DELETE /api/v1/account` (requires `"DELETE MY ACCOUNT"`), `/settings/account` UI + nav link.
    - **Production Docker & Deployment Docs:** Hardened `Dockerfile` (`node:24-bookworm-slim`, Playwright Chromium in `/ms-playwright` readable by non-root `nextjs`, copied runtime externals `pdfjs-dist`/`mammoth`/`playwright`, `scripts/migrate.mjs`, `HEALTHCHECK` on `/api/health`), updated `docker-compose.yml` (`init: true`, `shm_size: 256mb`, Milestone 9 env vars) and `.env.example`, and wrote `docs/deployment.md`.
    - **Tests:** Added `tests/e2e/hardening.spec.ts` + unit tests (`rate-limit.test.ts`, `headers.test.ts`, `mailer.test.ts`, `deleteCachedPdfByKey` in `cache.test.ts`).
- **Git-ignored local files (`research/`, never commit):** Phase 0 FlowCV captures, REA helper scripts, and Milestone 6 one-off patch helpers.

---

## Blockers & Open Decisions

- No implementation blockers. VPS firewall/TLS verification, external penetration testing and base-image scanning are deployment validation tasks.
- Release remains a separate reviewed merge from `development` to `main`; no merge was performed.

---

## Next Actions

1. Finish and push 11.2, then implement 11.3 integrity and 11.4 PDF/security lifecycle.
2. Run complete release gates and Docker verification; leave development ready for review. Do not merge main or claim VPS launch validation.

---

## Session Log (Newest First)

### 2026-12-09 — Codex: application remediation gates passed

- **Completed:** 11.4 tenant cache/lifecycle, deletion fencing, readiness and HTTP hardening verified. Browser-back guard must register before Next's listener; targeted regression and full production suite now pass. Omitted MCP job status is omitted from the DB patch, and idempotent responses use persisted metadata.
- **Checks:** npm run check PASS 52 files/183 tests; production build PASS; full E2E PASS 42/42, zero skipped, including 144 sample/template checks, stale-card payload, both editors' failed navigation, actual worker timeout/recovery, identical tenant exports and deletion race. Docker app/worker builds PASS. Initial Trivy scans completed; available distro updates applied and unused global package managers removed from runtime images. Final image scan/runtime smoke still pending; Docker Scout required login and was replaced with archive-only Trivy.
- **Uncommitted:** 11.4 checkpoint being committed/pushed; no user CV schema migration. Next: evaluate supported Debian 13 Node 24 base for remaining old-distro advisories; scan final images; restart loopback/private Docker services; visual/API smoke; finish 11.5 and push. Do not claim external VPS release validation.

### 2026-12-09 — Codex: final validation and image-scan remediation

- **Status:** Implementation complete; release gates still running. Check PASS 52 files/183 tests, including real worker timeout/process recovery and dispatch-time token signing. E2E 41/42: browser-back listener order identified and fixed via an early root layout guard; targeted source regression PASS. Full production rebuild and matching Docker rebuild now running with that guard and canonical MCP result/omitted status refinements.
- **Image scans:** Docker Scout required login, so used official Trivy against exported secret-free image archives (no Docker socket shared). Initial app scan identified outdated Debian packages and npm CLI-bundled tar/glob tooling; runtime Docker stage now applies available apt upgrades and removes unused npm/corepack/yarn. Worker scan is running. Re-scan updated final images before reporting results. CVE-2023-45853 source-package critical is documented by Debian as affecting contrib/minizip, which is not built into the bookworm zlib binary; retain raw scanner counts and this reachability disposition separately (https://security-tracker.debian.org/tracker/CVE-2023-45853). Do not claim zero container CVEs.
- **Next:** Finish full E2E, final image scans and local Docker rebuild/restart (avoid PostgreSQL restart during E2E), health/worker limits/visual smoke; update plan and commit/push. VPS/external deployment validation remains separate. No release/main merge.

### 2026-12-09 — Codex: PDF and HTTP hardening implemented

- **HEAD:** 7a9031f pushed integrity checkpoint.
- **Implemented, uncommitted:** Tenant-scoped renderer v2 cache keys, legacy cache invalidation, 24-hour/1-GiB cleanup at startup/daily and disk enforcement on publication; shared user-row locks fence deletion against late worker publication; ready/health 503 plus separate liveness; origin checks, nonce CSP/dynamic HTML, no-store and redacted errors. Streaming backpressure now keeps route authentication ahead of body buffering. Render base URL prefers configured internal origin after middleware normalization. Worker hard deadlines terminate process trees; PDF inspection moved inside worker.
- **Checks:** Check PASS 50 files/181 tests before the latest runtime-deadline/signing regressions; those checks running now. Initial lifecycle E2E 38/40: two worker host mismatches fixed. Next run 39/40: new browser-back assertion ran against the earlier build without the new guard; final rebuild pending. Tenant ownership/deletion race and nonce/origin/oversize tests passed. Both Docker images built successfully, but subsequent guard/streaming changes require rebuild before launch smoke. No user CV schema/data migrations.
- **Next:** Finish final build/check/E2E, rebuild/run local Docker with loopback/private worker, scan application/container dependencies and record base-image findings; visual smoke; commit/push verified 11.4/11.5. All secrets/backups remain ignored.

### 2026-12-09 — Codex: integrity checkpoint verified

- **Completed:** 11.3 concurrency, policy/scoring parity, provenance preservation, idempotency, draft-save/navigation and job/date fixes. Concurrent initial creation and edits return 409; stale rename/import leave newer content intact; policy errors return 422 through REST and MCP. Guest storage failures retain the live draft and block navigation.
- **Checks:** npm run check PASS 47 files/175 tests; full E2E PASS 37/37 (zero skipped), including isolated PostgreSQL races and denied-storage/failed-save browser regressions. Production build PASS; final rebuild will include subsequent canonical idempotency-response tweaks, which typecheck/unit tests cover.
- **Uncommitted:** Integrity checkpoint files being committed/pushed. No schema migration needed; pre-change PostgreSQL backup remains ignored.
- **Next:** 11.4 tenant PDF lifecycle/deletion fences/retention and HTTP hardening, then full build/E2E/Docker/scan release gates.

### 2026-12-09 — Codex: data integrity work

- **Branch / HEAD:** development at 24477a0 (resource checkpoint pushed).
- **Implemented, uncommitted:** Title-only rename with revision; atomic MCP update revision; optional MCP Master revision; import confirmation revision; first creation and idempotency conflict handling; shared persistence policy/scoring and provenance preservation; explicit guest-storage results; failed save/navigation guards and retry suppression; job status/date semantics. First-party onboarding/guest migration now supplies revisions.
- **Checks:** Initial integrity check PASS 47 files/175 tests, initial production build PASS. Additional concurrent PostgreSQL and browser failure cases added; latest full check and 37-test E2E running. Latest canonical idempotency response tweaks typecheck PASS; final production rebuild still required.
- **Next:** Finish integrity regressions, update 11.3 and push; implement tenant PDF cache/deletion fencing/retention/readiness/origin/nonce headers and final Docker/release gates.

### 2026-12-09 — Codex: resource isolation checkpoint

- **Completed:** 11.1 pushed as 9a68078; 11.2 private worker, process/queue/upload/parser/limiter bounds and isolated fixtures implemented.
- **Checks:** npm run check PASS (44 files / 171 tests), production build PASS, full E2E PASS (34/34, zero skipped), including all 144 sample/template combinations and worker failure recovery. npm audit zero vulnerabilities. Updated startup-secret tests separately PASS after tightening worker-secret placeholders.
- **Uncommitted:** Resource checkpoint files only, being committed/pushed together. Worker container build/scan awaits final release gate.
- **Next:** 11.3 concurrency, version policy parity and draft safety; then 11.4 lifecycle/security and 11.5 final validation.

### 2026-12-08 21:30 +06:00 — Codex

- **Branch / HEAD:** `development`; changes committed together with this handoff as `feat: modernize UI and add regional CV templates`.
- **Completed:** Milestone 10: Dhaka Professional, US Focus, Canada Modern, Dublin Essential, Sydney Professional and Remote Portfolio; country filters and sourced practical guidance; Bangladesh default onboarding and +880/city examples; modern teal/navy UI, home/destination showcase, gallery and simpler dashboard cards. Complete sample-only page fitting and independent column balancing; real user documents remain intact. Guest template/market defaults persist, and later manual design changes survive reload. README, regional-format notes, plan and handoff updated. No packages or AI functionality added; architecture guards unchanged.
- **Checks run:** `npm run check` PASS (41 files / 161 tests); `npm run build` PASS; `npm run test:e2e -- --workers=2` **33/33 PASS, 0 skipped**, including 144 fictional sample/template combinations. Docker build/restart PASS; both services healthy; health endpoint reports database connected. Live Playwright review of home, regional gallery, dashboard, Master CV and jobs at 1440px/1280px/390px: **15/15, 0 browser errors, 0px overflow**. Disposable visual-review account deleted successfully (HTTP 200). Earlier dev timing, stale test selectors and guest reload failures were resolved before the final green runs.
- **Uncommitted:** None after this milestone commit; no `research/` files tracked or staged.
- **Stopped at / next:** Updated app left running on `http://localhost:3000`; review new UI or take the next user task.

### 2026-12-08 20:57 +06:00 — Codex

- **Branch / HEAD:** `development` @ `768aab7`.
- **Completed:** Started Docker Desktop and existing EasyCV/PostgreSQL containers using `docker compose up -d --no-build`. App published on port 3000; local PostgreSQL published on port 5434.
- **Checks run:** Docker Compose reports both containers healthy; `GET http://localhost:3000/api/health` returns `status: ok` and `database: connected`; homepage returns HTTP 200. Docker access and localhost verification required execution outside the sandbox. Unit, lint, typecheck, build, and E2E suites not run for this startup request.
- **Uncommitted:** `STATE.md` only; no application changes, commit, or push.
- **Stopped at / next:** App left running at `http://localhost:3000`, ready for use.

### 2026-12-08 20:54 +06:00 — Codex

- **Branch / HEAD:** `development` @ `768aab7`; clean working tree at session start, matching the local `origin/development` reference.
- **Completed:** Project orientation: read `AGENTS.md`, `STATE.md`, `docs/plan.md`, README, package scripts/dependencies, architecture guards, and representative implementation paths. Confirmed Master CV provenance, shared CV rendering, deterministic scoring/validation, scoped MCP access, and revision-checked REST writes. No project-local `.agents/skills` directory exists; no machine-level skill applies to ordinary source orientation.
- **Uncommitted:** `STATE.md` only (this required handoff update); no application changes, commit, or push.
- **Checks run:** `git status` and recent commit history inspected. `npm run check`, `npm run test:e2e`, and build not run: orientation only. Earlier passing results remain historical.
- **Stopped at / next:** Ready for the user's next task; v1 milestones remain marked done. README status is stale. No release or merge performed.

### 2026-12-07 20:03 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Premium editorial redesign, international ATS template curation, balanced 1-page sample CVs, universal 4-way text alignment & SEO commit (pushed to `origin/development`)
- **Completed:**
  - **International ATS Template Curation & Full-Height Sidebars:** Curated all 18 presets (`src/lib/cv/templates/{presets,types,index}.ts`) in recruiter-trusted ATS order (7 strict single-column, 4 strict two-column mix, 7 modern EU/DACH sidebars) with restrained ink/navy/graphite/slate + whisper-neutral palettes, `marketTag`, and `bestFor`; updated `CvDocumentRenderer` (`src/components/cv/cv-document-renderer.tsx`) to stretch two-column & sidebar grids to full page height (`flex flex-col` + `flex-1`), and fixed `ScaledCvThumbnail` (`src/components/cv/scaled-cv-thumbnail.tsx`) to use absolute positioning on its scaled inner sheet (eliminating 390px mobile horizontal overflow).
  - **Balanced 1-Page Double-Column Sample CVs:** Enriched all 5 sample CV personas (`src/lib/cv/sample-profiles.ts` — Nadia Rahman, Dr. Henrik Lindholm, Camille Laurent, David Okafor, Priya Nair) across both primary and secondary columns so all 18 single-column, two-column mix, and sidebar templates render as balanced 1-page CVs (`83%–92%` secondary column fill across all 11 multi-column layouts).
  - **Universal 4-Way Text Alignment (`Left`, `Center`, `Right`, `Justify`):** Extended optional JSONB schemas (`textAlign` on CV entries, `bodyTextAlign` on style overrides, `bodyAlign` on Cover Letters — zero DB migration); added `<TextAlignToolbar />` across every CV text/bullet editor (`src/components/editor/section-forms.tsx`), Cover Letter body (`src/components/cover-letters/cover-letter-builder.tsx`), and Design Panel default (`src/components/editor/design-panel.tsx`) + curated 8 restrained accent swatches; wired Live Preview & PDF renderers (`src/components/cv/{section-blocks,cover-letter-renderer}.tsx`) with `list-inside` on centered/right bullet lists.
  - **Editorial Career Copy (Zero AI Slop) & Complete SEO Foundation:** Added full `metadataBase`, title template, Open Graph, Twitter cards (`src/app/layout.tsx`), `src/app/robots.ts`, `src/app/sitemap.ts`, `.font-display` (`Plus Jakarta Sans`), per-route metadata (`/templates`, `/try`, `/sign-in`, `/sign-up`), and JSON-LD (`SoftwareApplication`, `FAQPage`, `CollectionPage`). Rebuilt Landing `/` (`src/app/page.tsx`, `src/components/templates/landing-hero-preview.tsx`, `landing-template-strip.tsx`) into a 2-column FlowCV-grade editorial hero with live template switcher, career pillars, Career FAQ accordion, and clean footer; removed engineering/AI jargon across auth, dashboard, import, design panel, and add-content dialog.
  - **Templates Compare, Live ATS Readiness Popover, Personalized Onboarding & Dashboard Polish:** Added market tags, regional ATS filters, a floating **Side-by-Side Template Comparison** bar & modal, and `src/app/templates/loading.tsx`; added a clickable pure-TS **Live ATS Readiness (`ATS · XX/100`)** popover (`scoreCv()`) inside `CvThreePaneEditor`; personalized Onboarding Steps 1–3 Live Blueprint Preview with the signed-in user's real name (`profile-wizard.tsx`); added frosted hover quick-action pills (`Edit`, `PDF`), `tabular-nums`, and `src/app/(app)/dashboard/loading.tsx`.
  - **Tests, Docker & Cleanup:** Updated & expanded unit tests (`templates.test.ts`, `sample-profiles.test.ts`, `cv-render.test.ts`, `cover-letter-renderer.test.ts`) and Playwright E2E specs (`foundation.spec.ts`, `templates-onboarding.spec.ts`, `editor.spec.ts`); rebuilt Docker `easycv-app-1`; verified live on `http://localhost:3000`; purged all `@easycv.local` E2E test rows while keeping real user data intact.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`40/40` files, `158/158` tests); `npm run build`: pass; `npm run test:e2e`: **30/30 passed (0 skipped)**; live Playwright visual, SEO & column-fill audit (`1440px`, `1280px`, `390px`): **0 errors, 0px overflow**.
- **Stopped at:** Live on `http://localhost:3000` and pushed to `origin/development`; ready for review or merge to `main`.

### 2026-12-07 14:58 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ UI/UX audit fixes, public `/templates` live gallery & `/onboarding` guided setup commit (pushed to `origin/development`)
- **Completed:**
  - **14 Live-Verified UI/UX & Hydration Bug Fixes:**
    - Eliminated all React `#418` hydration errors: created pure UTC formatters (`src/lib/format-date.ts` + `format-date.test.ts`) replacing `.toLocaleDateString()` / `.toLocaleString()` across `/dashboard`, `/cover-letters`, `/import`, `/jobs`, and `/settings/mcp`; extracted `ScaledCvThumbnail` (`src/components/cv/scaled-cv-thumbnail.tsx`) and replaced nested `<a>`-in-`<a>` links in `ResumeThumbnailCard` and `LandingTemplateStrip` with stretched overlay `<Link>` elements.
    - Fixed right-edge modal clipping in `DialogContent` (`min-w-0 overflow-x-hidden [&>*]:min-w-0`) and `PickFromMasterDialog`.
    - Fixed unscrollable left-edge preview clipping and dead vertical voids in `CvPaginatedPreview` and `CoverLetterBuilder` via layout-exact scaled page frames (`transformOrigin: "top left"` + `mx-auto`), and moved Cover Letter `View final PDF` into the Live Preview header bar.
    - Fixed crushed `1280px` Kanban columns on `/jobs` by moving `job-detail-panel` into a non-modal right-hand shadcn `<Sheet>` (`showOverlay={false}` on `sheet.tsx`), grouping `Board | Table` alongside Search/Status, and switching mobile KPI stats to a compact 2×2 grid.
    - Polished design tokens (`--radius: 0.625rem`, crisp `bg-card` white `Input`/`Textarea`/outline `Button` with `h-9` alignment) and extracted `<EasyCvBrandMark />` (`src/components/shell/brand-mark.tsx`) across public, auth, and app pages.
    - Upgraded Studio & Design UX: relocated overlapping bottom Undo/Redo pills into the top toolbar on Resume Studio and Cover Letter Builder, added mobile `Preview` tab + auto-`Fit` (`0.42`) zoom + 2-row compact mobile bar, hid duplicate `Contact & Basics` heading inside expanded Personal Details card, added Sonner Undo toasts on section/entry delete, fixed misleading default `Date format` & `"mix"` column mode (`keystone-grid`) in `DesignPanel`, and curated inline templates to 6 featured picks + `"Show all 18 templates"` toggle.
  - **Pre-Sign-In Live Template Gallery & Guided Profile Onboarding (Zero AI, Clean-Room):**
    - Created 5 clean-room realistic multi-section sample CV personas + `createGuidedStarterDocument()` (`src/lib/cv/sample-profiles.ts` + `sample-profiles.test.ts`) and deterministic template/regional format recommendation engine (`src/lib/cv/recommend.ts` + `recommend.test.ts`).
    - Built public pre-sign-in `/templates` gallery (`src/app/templates/page.tsx`, `src/components/templates/template-gallery-client.tsx`) rendering all 18 live populated CVs with a 5-persona switcher, ATS/layout filters, search, full-size live Preview modal, and smart handoff (`/try?template=<id>` for guests; safe Master CV apply vs new version chooser for signed-in users), plus added a featured live template strip on Landing `/` (`src/components/templates/landing-template-strip.tsx`).
    - Built 4-step Guided Profile Onboarding wizard (`/onboarding`, `src/components/onboarding/profile-wizard.tsx`) asking Resume Track, Experience Stage, Target Field, Target Country/Region, Layout/ATS Preference, and Content Highlights → displaying Top 3 suggested templates with plain-English reasons, auto-configured regional defaults (`US Letter` vs `A4`, photo etiquette, starter section order), and an expandable live 18-template non-binding grid; wired into Landing `/`, `/templates`, `/try?template=...`, and `/dashboard` empty Master CV card.
  - **Tests & Live Verification:** Added unit tests (`format-date.test.ts`, `recommend.test.ts`, `sample-profiles.test.ts`) and Playwright E2E spec (`tests/e2e/templates-onboarding.spec.ts`), rebuilt Docker `easycv-app-1`, and verified all 19 routes/viewports live on `http://localhost:3000`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`40/40` files, `156/156` tests); `npm run build`: pass; `npm run test:e2e`: **30/30 passed (0 skipped)**; live Playwright hydration & visual audit across `1440px`, `1280px`, `390px`: **0 errors, 0px overflow, visually verified**.
- **Stopped at:** Live on `http://localhost:3000` and pushed to `origin/development`; ready for review or merge to `main`.

### 2026-12-07 06:21 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Bug audit & UI modernization commit (pushed to `origin/development`)
- **Completed:**
  - **Master CV Template & Style Persistence (P0):** Added `template_id` (`text`, default `'classic-clean'`) and `style_config` (`jsonb`) to `master_cv` (`src/lib/db/schema.ts` + generated & applied `drizzle/0001_keen_thor.sql`); wired end-to-end across `src/lib/mcp/queries.ts`, `GET`/`PUT /api/v1/master-cv`, `GET /api/v1/master-cv/pdf` (including `Cache-Control: private, no-cache, must-revalidate`), `POST /api/v1/versions` (`fromMaster` inheritance), `POST /api/v1/import/[importJobId]/confirm`, `auth-form.tsx` guest migration, `tools.ts` (`get_master_cv`), `/master-cv`, and `/dashboard` (removing the hardcoded `classic-academic` override).
  - **Race-Safe Autosave & Navigation/PDF Flushing (P0):** Replaced `dirtyRef` debounce logic in `cv-three-pane-editor.tsx` and `cover-letter-builder.tsx` with a monotonic `changeSeqRef` + `inFlightPromiseRef` save queue, `beforeunload` unsaved guard, and automatic pre-navigation / pre-PDF flush + `router.refresh()` so Dashboard thumbnails and PDFs never lag behind edits.
  - **Rendering, Pagination & Form Fixes (P1):** Synced `CvPaginatedPreview` off-screen measurement grids with `getTwoColumnGridTemplate(preset.layout, style)`; wired `headerSeparator: "icons"` (inline SVG contact glyphs), `dateLocationPosition: "split"` & `"left"` across Experience/Education/Projects/Volunteering/Custom, clickable company URLs under `company-role` and `below` subtitle placement, and uniform `accentTargets`; added missing `Volunteering` (`location`, `Current`), `Custom` (`url`), and `Languages` (`certification`) fields in `section-forms.tsx`; updated `mergeCvDocuments` to keep multiple same-type sections distinct by title.
  - **Modern shadcn/ui Controls & App-Wide Polish (P2):** Installed shadcn `select`, `popover`, `alert-dialog`, and `sonner` (mounted `<Toaster />` in `src/app/layout.tsx`, removed unused `cn` & `next-themes` packages); replaced all 16 native `<select>` / `<NativeSelect>` menus across Design Panel (with live font previews), Studio Editor, Section Forms, Cover Letters, Import Review, Job Tracker (with colored stage dots), and MCP Settings and deleted `native-select.tsx`; replaced raw checkboxes, textareas, and OS color picker with shadcn `Checkbox`/`Switch`/`Textarea`/`Popover` + added `CvMonthYearInput` popover date picker; added `AlertDialog` confirmations on destructive deletes/revokes, Sonner toast notifications, and warm editorial card polish on `/import`, `/settings/mcp`, `/settings/account`, `/sign-in`, `/sign-up`, and `/`.
  - **Tests & Live Verification:** Added unit tests (`cv-render.test.ts`, `queries.test.ts`), updated Playwright E2E selectors for Radix `<Select>` (`editor.spec.ts`, `jobs.spec.ts`) + added Master CV template/style persistence & inheritance E2E assertions, rebuilt Docker `easycv-app-1` + applied migration, and visually verified live screenshots on `http://localhost:3000`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `145/145` tests); `npm run build`: pass; `npm run test:e2e`: **28/28 passed (0 skipped)**; Docker rebuild + migration + live visual verification (`http://localhost:3000`): **PASS**.
- **Stopped at:** Ready for user testing on `http://localhost:3000` and merge to `main` when approved.

### 2026-12-07 02:25 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Dynamic CV & full FlowCV-parity shadcn/ui upgrade commit (pushed to `origin/development`)
- **Completed:**
  - Installed official shadcn/ui `dialog` and `checkbox` primitives (`src/components/ui/{dialog,checkbox}.tsx`) and extended `src/lib/cv/schema.ts`, `render-text.ts`, `editor-helpers.ts`, and `templates/*` with backwards-compatible optional JSONB dynamic fields (`pageBreakBefore`, `extraDetails`, bounded `photoUrl`, Skills `displayStyle`/`columns`, date formatting, granular font boosts, entry/heading/color/link/footer overrides) plus **18 clean-room templates** (`academic-minimal`, `oxford-banner`, `quartz-framed`, `nordic-split`, `studio-rail`).
  - Upgraded shared CV Live Preview & Chromium PDF renderers (`cv-theme.ts`, `section-blocks.tsx`, `cv-document-renderer.tsx`, `cv-paginated-preview.tsx`, `render/cv/[renderId]/page.tsx`) for 100% parity across `pageBreakBefore`, Skills `grouped`/`grid`/`compact`/`pills` (1–3 cols), photo header, date formats, and rich footers.
  - Built dynamic Content Studio: compact draggable per-entry rows with 1-click `Eye`/`EyeOff` show/hide toggles (`3/5` active counts), focused in-place `EntryEditorView` (`entry-editor-view.tsx`) with Markdown formatting toolbar & full Project/Experience/Skill fields, 4-column `+ Add Content` modal (`add-content-dialog.tsx`) supporting unlimited multiple `Skills` & `Custom` sections, `+ Pick from Master CV` dialog (`pick-from-master-dialog.tsx`), progressive `+ Add details` chips & Profile Photo upload (`section-forms.tsx`), and Studio Top-Bar Document Switcher.
  - Upgraded `design-panel.tsx` to all 14 `IntersectionObserver` scroll-spy sections + wide 18-template `Browse templates` modal, dynamic sidebar column ratio, manual `Page break` scissors toggles, all 5 Font Size & 4 Spacing steppers, Entry Layout `Advanced settings`, 7-checkbox `Apply Accent Color` matrix, Photo/Link/Footer controls, and Skills section layout controls.
  - Added `duplicateFromVersionId` to `POST /api/v1/versions`, Dashboard `Search resumes` + `Grid / List` toggle + `Duplicate` & inline `Edit title` (`dashboard-gallery-client.tsx`, `resume-thumbnail-card.tsx`), Cover Letter 1-click `Copy resume design` (`cover-letter-builder.tsx`), and warm Job Tracker Kanban polish (`job-tracker-client.tsx`).
  - Added regression unit tests (`templates.test.ts`, `cv-render.test.ts`) and a new Playwright E2E test (`tests/e2e/editor.spec.ts`), rebuilt Docker `easycv-app-1`, and visually verified all screens live on `http://localhost:3000`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `143/143` tests); `npm run build`: pass; `npm run test:e2e`: **28/28 passed (0 skipped)**; live Docker visual verification (`http://localhost:3000`): **PASS**.
- **Stopped at:** Ready for user testing on `http://localhost:3000` and merge to `main` when approved.

### 2026-12-07 01:20 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ FlowCV-inspired shadcn/ui redesign commit (pushed to `origin/development`)
- **Completed:**
  - Installed 16 official shadcn/ui (`new-york`) primitives (`sidebar`, `sheet`, `separator`, `skeleton`, `avatar`, `badge`, `tooltip`, `collapsible`, `dropdown-menu`, `scroll-area`, `slider`, `switch`, `toggle`, `toggle-group`, `textarea`, `src/hooks/use-mobile.ts`) + shadcn-styled `native-select.tsx`, and updated `src/app/globals.css` with warm alabaster & warm-stone `--sidebar*` theme tokens.
  - Replaced top horizontal nav with persistent warm-stone shadcn `Sidebar` shell (`src/components/shell/app-shell.tsx`, `src/app/(app)/layout.tsx`) on workspace/overview pages and full-width Studio canvas + slide-over `Sheet` menu (`StudioNavTrigger`) on editor routes.
  - Rebuilt `/dashboard` (`src/app/(app)/dashboard/page.tsx`, `src/components/dashboard/resume-thumbnail-card.tsx`, `src/components/dashboard/new-version-button.tsx`) into a visual **"My Resumes"** gallery with dashed `+ New version from Master CV` creation tile and responsive live-scaled `<CvDocumentRenderer />` thumbnail cards for Master CV and all versions.
  - Rebuilt the Resume Studio Editor (`src/components/editor/cv-three-pane-editor.tsx`, `section-forms.tsx`) with floating rounded studio top bar, collapsible Personal Details card, stacked draggable accordion section cards, floating bottom Undo/Redo pill, and sticky live preview; rebuilt `src/components/editor/design-panel.tsx` into an anchored multi-card Customize Studio (sticky jump rail, visual 13-template grid, column toggles + section order list, stepped shadcn `Slider`s, visual Entry Layout & Section Heading cards, font pickers, color swatches, header alignment, page numbers `Switch`).
  - Extended `cvStyleOverridesSchema` & template/preview/PDF renderer (`src/lib/cv/schema.ts`, `templates/{types,index}.ts`, `src/components/cv/{cv-theme,section-blocks,cv-document-renderer,cv-paginated-preview}.tsx`) with optional `entryStyle`, `headingCase`, and `sectionSpacingMm` overrides + unit tests (`templates.test.ts`).
  - Aligned Cover Letters gallery & builder (`src/app/(app)/cover-letters/*`, `src/components/cover-letters/*`) and Guest `/try` (`src/app/try/page.tsx`) with the warm shadcn/ui studio design.
  - Rebuilt Docker container (`easycv-app-1`) and visually verified live screenshots on `http://localhost:3000`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `142/142` tests); `npm run build`: pass; `npm run test:e2e`: **27/27 passed (0 skipped)**; Docker live visual verification: **PASS**.
- **Stopped at:** Ready for user testing at `http://localhost:3000` and merge to `main` when approved.

### 2026-12-06 23:19 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ accurate PDF parsing & Academic Classic template commit (pushed to `origin/development`)
- **Completed:**
  - Fixed all 6 deterministic PDF layout and text-parsing inaccuracies found against the user's 2-page resume (`src/lib/import/{pdf,heuristics,text,index}.ts`): line-level 2-column gutter detection, exact `item.width` spacing, detached right-aligned locations on line 2, stripped bottom page counters (`1 / 2`), joined wrapped bullets & wrapped skill lines, extracted PDF hyperlink annotations (`page.getAnnotations()`), preserved piped headlines & `Role, Company` pairs, split `Project | Tech Stack`, and preserved Education `Present` + `CGPA`.
  - Added 13th strict-ATS template preset `classic-academic` (**"Academic Classic"**) with `academic-rule` headings, `academic` entry styling (bold role + italic company, right-stacked dates/locations, inline project tech stacks with `↗` links, centered `1 / 2` page footers in preview and `@page` print CSS), cover letter parity, and a preview template picker on `/import`.
  - Added regression unit tests (`templates.test.ts`, `cv-render.test.ts`, `pdf.test.ts`, `text.test.ts`), rebuilt `easycv-app-1`, and verified the user's exact 2-page PDF end-to-end against `http://localhost:3000` (0 warnings, 4/5/7/2 exact entries, valid `classic-academic` PDF export).
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `141/141` tests); `npm run build`: pass; `npm run test:e2e`: **27/27 passed (0 skipped)**; live Docker smoke test against `http://localhost:3000`: **PASS** (0 warnings, `78 KB` `classic-academic` PDF).
- **Stopped at:** Ready for user testing on `http://localhost:3000` and merge to `main` when approved.

### 2026-12-06 22:04 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ PDF import & dashboard Master CV fix commit (pushed to `origin/development`)
- **Completed:**
  - Fixed Docker standalone PDF import crash (`DOMMatrix is not defined`) by adding pure-TS 2D `DOMMatrix`/`ImageData`/`Path2D` polyfills in `src/lib/import/pdf-globals.ts`, registering them at Next.js server boot in `src/instrumentation.ts` (preventing preloaded `pdfjs-dist` module failure), and configuring cross-platform `cMapUrl` & `standardFontDataUrl` in `src/lib/import/pdf.ts`.
  - Hardened deterministic resume parsing in `src/lib/import/{heuristics,text}.ts` (bare-domain URL stripping & pipe/bullet contact splitting, extended section headings, per-section schema validation resilience).
  - Improved failed-import recovery UX in `src/components/import/import-review-client.tsx` (explicit failure banner + disabled empty save) and added the **Master CV Overview** card to `src/app/(app)/dashboard/page.tsx`.
  - Added unit tests (`pdf.test.ts`, `text.test.ts`) and live PDF upload E2E test (`tests/e2e/import.spec.ts`), rebuilt `easycv-app-1`, and verified real PDF upload directly against `http://localhost:3000`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `139/139` tests); `npm run build`: pass; `npm run test:e2e`: **27/27 passed (0 skipped)**; Docker container PDF import E2E (`PLAYWRIGHT_BASE_URL=http://localhost:3000`): **3/3 passed**.
- **Stopped at:** Ready for user testing on `http://localhost:3000` and merge to `main` when approved.

### 2026-12-06 20:40 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ live-DB & Docker hardening fixes commit (pushed to `origin/development`)
- **Completed:**
  - Verified production Docker Compose stack (`easycv-postgres-1` + `easycv-app-1`) and ran all 26 Playwright E2E tests against live PostgreSQL, uncovering and fixing 4 real production issues:
    1. Copied `node_modules/drizzle-orm` in `Dockerfile` so `docker compose exec app node scripts/migrate.mjs` runs cleanly inside the standalone runner image.
    2. Fixed `src/lib/auth/client.ts` to derive `baseURL` from `window.location.origin` in the browser (preventing build-time inlined `NEXT_PUBLIC_APP_URL` CORS/CSP failures on non-default domains/ports).
    3. Added `resolveInternalRenderBaseUrl()` in `src/lib/pdf/render.ts` and bracket env lookup in `src/lib/env.ts` so Chromium PDF routes (`/api/v1/master-cv/pdf`, `/api/versions/[versionId]/pdf`, `/api/v1/cover-letters/[coverLetterId]/pdf`, and MCP PDF tools) always hit local loopback instead of build-inlined `NEXT_PUBLIC_APP_URL` or an external reverse proxy.
    4. Aligned Better Auth `rateLimit` rules in `src/lib/auth/index.ts` (30 req/min on sign-in/sign-up) with the HTTP route limiter.
  - Updated 4 strict/stale Playwright assertions in `tests/e2e/{cover-letters,editor,import,mcp}.spec.ts` uncovered on the first full live-DB run.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`37/37` files, `137/137` tests); `npm run build`: pass; `npm run test:e2e`: **26/26 passed (0 skipped)** against live Docker Postgres; `docker compose up -d --build` + `docker compose exec app node scripts/migrate.mjs` + `/api/health`: pass.
- **Stopped at:** All v1 milestones (0–9), Docker container stack, and all 26/26 live-DB E2E suites verified passing on `development`.

### 2026-12-06 20:09 +06:00 — Antigravity (`Gemini 4 Neon`)

- **Branch / HEAD:** `development` @ Milestone 9 commit (pushed to `origin/development`)
- **Completed:**
  - Implemented reusable fixed-window HTTP rate limiter (`src/lib/security/rate-limit.ts` + `rate-limit.test.ts`) across auth, import, PDF, and account routes.
  - Added strict self-hosted CSP & security headers (`src/lib/security/headers.ts` + `headers.test.ts` + `next.config.ts`).
  - Wired Better Auth email verification & password reset (`src/lib/email/mailer.ts` + `mailer.test.ts`, `src/lib/auth/{index,client}.ts`, `/forgot-password`, `/reset-password`, `/verify-email`, and `"Forgot password?"` link).
  - Implemented account JSON export (`GET /api/v1/account/export`), confirmed permanent deletion (`DELETE /api/v1/account` + cached PDF cleanup), and `/settings/account` UI + nav link.
  - Hardened `Dockerfile` (Playwright Chromium + runtime externals + `scripts/migrate.mjs` + `HEALTHCHECK`), updated `docker-compose.yml` & `.env.example`, and wrote `docs/deployment.md`.
  - Added `tests/e2e/hardening.spec.ts`, updated `docs/plan.md` (Milestone 9 marked `done`), and synced `STATE.md`.
- **Uncommitted:** None after commit/push.
- **Checks run:** `npm run check`: pass (`tsc --noEmit` + `eslint .` + `37/37` test files, `137/137` tests); `npm run build`: pass; `npm run test:e2e`: pass (`19 passed, 7 skipped` while Docker Postgres is offline).
- **Stopped at:** All v1 milestones (0–9) complete on `development` and pushed to `origin/development`; ready for live-DB/Docker smoke check and merge to `main`.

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

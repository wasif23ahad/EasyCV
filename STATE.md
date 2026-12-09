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
| **Last Updated** | 2026-12-09, Asia/Dhaka |
| **Last Active Agent** | Codex |
| **Branch** | development |
| **HEAD Commit** | Milestone 11 final checkpoint; see git log -1 |
| **Uncommitted Changes** | None after the accompanying final commit/push |
| **Active Milestone** | Milestones 0–11 implemented; external production deployment validation remains separate |
| **Verification Status** | Check PASS (52 files / 183 tests); production build PASS; complete E2E PASS (42/42, zero skipped), including all 144 sample/template checks; final Docker images build PASS; visual smoke 12/12 with zero browser errors/overflow; Docker PDF 200/import 201; real worker and PostgreSQL outages: readiness 503, liveness 200, recovered readiness 200; npm audit zero vulnerabilities. |

---

## Active Work & Local State

- Milestone 11 application changes are complete. Checkpoints pushed: 9a68078 (deployment/dependencies), 24477a0 (resource isolation), 7a9031f (integrity), dbb011d (PDF/HTTP hardening), followed by the final image/runtime verification checkpoint.
- Running locally at http://localhost:3000. App/PostgreSQL host ports bind to loopback (3000/5434). Private worker has no host ports, uses an internal-only network, 512 MiB memory, 128 PIDs, read-only root and no DB/auth secret. Separate worker credential is present.
- Docker internal rendering uses easycv-web.internal to avoid Chromium's HTTPS upgrade for the bare app hostname. Runtime images use Node 24 / Debian 13, available distro updates, and no unused global npm/corepack/yarn tools. Local .env explicitly uses development mode for HTTP; production startup still rejects unsafe secrets/URLs/missing mail.
- PostgreSQL backup taken before persistence changes: ignored storage/backups/before-milestone11.dump (64,501 bytes). No CV schema migration required. Test DB easycv_test and storage/e2e are isolated from application data. Disposable visual fixture was deleted (200).
- Final scan results: app-final: OS 0 critical / 46 high / 53 medium / 66 low; 0 fixable high/critical; Node package findings 0; worker-final: OS 1 critical / 85 high / 184 medium / 144 low; 0 fixable high/critical; Node package findings 0. Raw reports in ignored storage/scans/reports, screenshots/report in storage/visual-11, availability proof in storage/availability-11.json. Docker Scout required login; official Trivy scanned exported image archives without Docker socket access. A shared-cache scan collision was retried sequentially.
- No AI functionality, paid queue, Redis, new VM or template design changes added.

---

## Blockers & Open Decisions

- No application implementation blockers. Public-launch sign-off remains pending OS advisory review: the worker includes scanner-critical CVE-2026-6653 (libxml2), classified minor/no-DSA by Debian with no stable Trixie fix listed. It is not claimed fixed or proven exploitable through EasyCV. Scanner severities and application reachability are separate. See docs/deployment.md and the raw reports.
- Public VPS firewall/TLS verification, real production email delivery and external penetration testing were not performed. No production release or main merge was made.

---

## Next Actions

1. Review remaining OS advisories and validate VPS firewall/TLS, production credentials and actual email recovery before launch.
2. Deploy/merge only through the user's release review. Development contains all verified remediation checkpoints.

---

## Session Log (Newest First)

### 2026-12-09 — Codex: Milestone 11 implemented and verified

- **Completed:** All approved application remediation and local release gates; final container base/alias fixes and deployment notes. Check PASS (52 files / 183 tests); production build PASS; complete E2E PASS (42/42, zero skipped), including all 144 sample/template checks; final Docker images build PASS; visual smoke 12/12 with zero browser errors/overflow; Docker PDF 200/import 201; real worker and PostgreSQL outages: readiness 503, liveness 200, recovered readiness 200; npm audit zero vulnerabilities.
- **Image scans:** app-final: OS 0 critical / 46 high / 53 medium / 66 low; 0 fixable high/critical; Node package findings 0; worker-final: OS 1 critical / 85 high / 184 medium / 144 low; 0 fixable high/critical; Node package findings 0. Residual OS advisories require deployment review; no zero-container-CVE or public-launch claim.
- **Uncommitted:** None after final commit/push; raw artifacts, local secrets, backups and research remain ignored.
- **Next:** External deployment validation and release review; application left running with all three services healthy.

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

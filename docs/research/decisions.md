# Phase 0 Product & Architecture Decisions

This document turns the Phase 0 FlowCV study ([`flowcv-spec.md`](./flowcv-spec.md)) into concrete v1 design decisions for EasyCV. Every decision states its evidence basis (`[observed]`, `[inferred]`, or `[unknown]`) and resolves the Phase 0 time-box defaults from [`docs/plan.md`](../plan.md).

## 1. Resolution of Phase 0 Open Questions

| Question | Phase 0 Evidence | EasyCV v1 Decision |
|---|---|---|
| **Where is the PDF produced?** | `[inferred]` Server-side (`/api/resumes/download`, `/api/letters/download` in bundle `ev_5c85ea1d...`; no client-side download on guest click `ev_aa980ff9...`). | **Server-side headless Chromium (Playwright)** rendering the exact `/render/cv/<renderId>` React markup, cached by content+style+renderer hash. Matches both FlowCV's server-side model and EasyCV's preview=PDF guarantee. |
| **Bullet formatting** | `[observed]` FlowCV exposes rich-text Bold, Italic, Underline, Bulleted list, Link, and 4 text alignments (`ev_64c9ec8e...`). | **Plain text bullets with light inline bold, italic, and links** (no underline/justify controls). Keeps `CvDocument` deterministic for ATS scoring, Markdown/plain-text MCP output, and fabrication checks while covering real resume needs. |
| **Account required** | `[observed]` Guests browse templates, create a resume/cover letter, edit content, and customize styles via `localStorage` (`flowcv-state`), hitting a sign-up modal at `Download` and `Import` (`ev_99788b64...`, `ev_aa980ff9...`, `ev_edc07490...`). | **Browse templates and edit a local draft without an account** (`localStorage` draft); require email/password sign-up (Better Auth) to persist to Postgres, export PDF, import files, or create MCP tokens, migrating the local draft cleanly on sign-up. |
| **Template system** | `[observed]` FlowCV offers 100+ presets backed by shared layout/font/color/spacing parameters (`ev_99788b64...`, `ev_68359d34...`). | **Data-driven presets over 4 layout primitives** (`classic`, `sidebar-left`, `sidebar-right`, `header-two-column`) with **12 original presets** in v1, flagging sidebar layouts as `"modern ATS only"`. |
| **Import UX** | `[inferred]` Server-side parsing (`/api/resumes/import_resume`); `[unknown]` review UI not observed without an account. | **Parse on server (PDF, DOCX, paste text) → explicit review & edit screen → save into Master CV** (or merge entries), plus AI-assisted import via MCP `upsert_master_cv`. |

---

## 2. What EasyCV Adopts (Original Implementations)

1. **Zero-friction guest editor + clean `Content` / `Customize` split** (`[observed]` in FlowCV):
   - Keeping editing (`Content`) and styling (`Customize`) separate reduces visual noise while keeping the live preview visible beside both.
   - EasyCV builds a three-pane desktop layout (section navigator / form editor / paginated live preview) so switching between sections and entries stays fast without losing context.
2. **Self-hosted open-license fonts** (`[observed]` FlowCV serves 35 WOFF2 open fonts from its own CDN):
   - EasyCV bundles curated SIL OFL Serif, Sans, and Mono families through `@fontsource` so live preview and Chromium PDF use byte-identical fonts with zero third-party font network requests.
3. **Relative typography scale & physical margin units** (`[observed]` base `pt` + heading/name offsets + `mm` margins + A4/Letter toggle):
   - EasyCV models typography as `baseFontSizePt` plus clean scale tokens and explicit page format (`A4` | `Letter`) and `mm` margins, ensuring predictable print output.
4. **Shared design & PDF engine for Cover Letters** (`[observed]` FlowCV's `/cover-letter/design` reuses resume fonts, colors, margins, and footer):
   - EasyCV's Milestone 7 cover letters reuse the same `src/components/cv/` styling tokens, fonts, and headless Chromium `renderPdf()` pipeline, and prefill sender details directly from the Master CV.
5. **Job Tracker board + table dual view** (`[observed]` FlowCV `/job-tracker` offers Board + Table views with `Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected` + search):
   - EasyCV's Milestone 8 ships both Kanban and Table views with those 5 default statuses, search/filter, linked CV versions and cover letters, tasks, and basic application stats — all free in v1 (no Pro paywall).
6. **Self-service account lifecycle** (`[inferred]` from FlowCV `/settings` & `/api/auth/delete_account`):
   - EasyCV includes email verification, password reset, full account data export, and account deletion (Milestone 9).

---

## 3. What EasyCV Simplifies & Improves Over FlowCV

1. **Master CV + Provenance-Tracked Tailored Versions (Core Product Upgrade)**:
   - `[observed]` FlowCV manages isolated resume copies (`Duplicate`) with no shared source of truth.
   - **EasyCV decision:** One canonical **Master CV** (`master_cv`) holds all truthful career history. Every tailored version (`cv_version`) is a full `CvDocument` copy whose entries retain `sourceEntryId` pointing to their Master CV entry—powering the Master-vs-version diff view and deterministic anti-fabrication checks.
2. **Whole-Document Revisioned Saves Instead of 15 Field Endpoints**:
   - `[inferred]` FlowCV uses ~15 granular mutation endpoints (`save_entry`, `save_section_name`, `save_personal_details`, `save_customization`, etc.).
   - **EasyCV decision:** Validate and persist complete `CvDocument` updates through one shared Zod schema (`src/lib/cv/schema.ts`) and a shared service layer (`src/lib/services/`) with optimistic `revision` checks on autosave. Both REST `/api/v1/*` and MCP tools call the exact same service functions, preventing drift and endpoint sprawl.
3. **Focused Customization Surface (ATS-Safe Defaults)**:
   - `[observed]` FlowCV exposes 14 nested customization panels including photo overlays, background-image pages, and 10 per-element accent toggles.
   - **EasyCV decision:** Expose high-impact, ATS-safe design controls in v1: template preset (12 original designs across 4 primitives), page size (`A4`/`Letter`), layout columns, font pairing (body + optional heading/name font), base font size + line height + margins, single accent color, heading/header style, and footer (`page numbers`). Omit background-image resumes (poor ATS/print legibility) and photo cropping in v1.
4. **Canonical Section Set**:
   - `[observed]` FlowCV offers 15 section types (including `Declaration` signature blocks and `References`).
   - **EasyCV decision:** Support the 11 core `CvDocument` section types defined in `docs/plan.md` (`summary`, `experience`, `education`, `skills`, `projects`, `certifications`, `publications`, `languages`, `awards`, `volunteering`, `custom`), which cover modern ATS resumes cleanly while `custom` handles anything else (e.g. courses, interests, references).
5. **First-Class Editor Undo/Redo**:
   - `[observed]` No global editor undo/redo controls appeared in FlowCV's guest toolbar.
   - **EasyCV decision:** Build explicit client-side document undo/redo history into Milestone 5's editor state.

---

## 4. What EasyCV Intentionally Rejects

1. **No In-App AI Features (Hard Rule)**:
   - `[observed]` FlowCV embeds Pro-gated AI tools across a dedicated `/resume/ai-tools` tab and inline description/skill buttons (`Improve Writing`, `Suggest Content`, `Grammar Check`, `Shorter`, `AI Skill Suggestions`, `AI translate`).
   - **EasyCV decision:** **Zero LLM SDKs, model keys, or AI buttons in EasyCV** (enforced by `tests/architecture/no-ai.test.ts`). All tailoring, rewriting, summary drafting, and cover letter drafting happen via the user's own AI connected over **EasyCV's stateless MCP server** (`POST /mcp` + `easycv-mcp` stdio bridge), governed by EasyCV's deterministic validation and scoring rules.
2. **No Adjacent Micro-Products in v1**:
   - `[observed]` FlowCV bundles `/websites`, `/email-signatures`, and `/org/*` team portals.
   - **EasyCV decision:** Strictly out of scope for v1. Focus exclusively on Master CV, tailored CV versions, MCP server, PDF export, import, cover letters, and job tracker.
3. **No Paywalls or Plan Gates in v1**:
   - `[observed]` FlowCV gates >1 resume, Job Tracker, and AI tools behind Pro.
   - **EasyCV decision:** Payments, Stripe, and plan limits are explicitly deferred past v1 (`docs/plan.md`).

---

## 5. Clean-Room & Residual Unknowns

- **Clean-room check:** Zero FlowCV code, CSS, icons, images, templates, or copy text were copied into this repository. All EasyCV templates, components, and copy will be authored from scratch.
- **Residual unknowns accepted under Phase 0 time-box:**
  - Exact FlowCV authenticated import review UX, exact `Content-Disposition` filename format, exact `flowcv-state` -> account migration payload, and Pro-gated Job Tracker card modal details. None of these block Milestone 1–9 because EasyCV's designs for each are fully specified above and in `docs/plan.md`.

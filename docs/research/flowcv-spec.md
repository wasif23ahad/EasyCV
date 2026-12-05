# FlowCV Behavioral Specification (Phase 0 Research)

Clean-room behavioral study of FlowCV (`flowcv.com` and `app.flowcv.com`) conducted with REA (`rea-agents@7.0.0`) on `2026-12-06`. Raw captures remain in the git-ignored `research/flowcv/` folder and are never committed.

## Evidence Legend & Scope

Every statement below is tagged with its epistemic status:

- **`[observed]`** — Directly observed in REA browser scenario captures (accessibility trees, URLs, network transactions, storage keys) or static REA web-bundle observations (`analyze-web-bundle`).
- **`[inferred]`** — Reasoned from observed UI, storage keys, or static endpoint candidates without executing the authenticated/server path.
- **`[unknown]`** — Not observed (requires an authenticated FlowCV account, a Pro subscription, or server-side access). Pro gates were not bypassed.

### Primary REA Evidence IDs (Local Archive Only)

| Capture | REA Parent Evidence ID | Scope |
|---|---|---|
| Landing page | `ev_2428eed8b1d37b27594ebc79dd600b7634dac69cbb4b1300fb3d5d9538618452` | Marketing landing page (`flowcv.com/`) |
| Blank resume creation | `ev_20a46f516abfcf73ef1a18fbf644e999fb124a1f5fd58366d0bd3eb7f5bcf920` | Guest `/resumes` → `/resume/content` |
| Add Content dialog | `ev_add461b3db7cc07ca7032d939859948d4dd3cb5e2c24189903e31ae4f47fb9cb`, `ev_97fbf87860d05b646cfdee069ae4321c48fd2e7ad96cf0a5c9742c74b9ce2829` | Section catalog, DOM structure, guest storage |
| Template galleries | `ev_99788b64a7605e9fe87d249d88a91ef8f9511b9fb92b5602a668a2695941b2e6` | Public gallery, in-app picker, `/api/auth/init_user` |
| Customize panel & fonts | `ev_68359d34835abd1b2e3aafcd2781a55b936044b3ba36a830b9a801ba4bab54bc`, `ev_c9ea91814dd6431a301a8ca3cf4d66ff2ec94d06871919c5c2289a286f21370b` | Full `/resume/customization` controls & font catalog |
| Download gate | `ev_aa980ff981c7f2880279cb58ed13e593b68099e3654b2a00f915c8533d8520c3` | Guest Download action & sign-up dialog |
| Editor forms & sections | `ev_eb2e955b0e4cb9c4ea9588872811f2bf1aee718608193aa47a9a1e7c1e4ab412`, `ev_64c9ec8e336cfc93dd0903c8c795cc90a41897f8735eb1be4fbc3fb5f347a63d` | Personal Details, Work, Education, Skills forms |
| Import gate | `ev_edc074905c55145a531bac8a0b93d491ff130277e52b4863baf90a359e03d24a` | Guest Import action & sign-up dialog |
| Cover letters, Job tracker, AI tab | `ev_2fd96beb8bff40f563a89882bbb8a667ccd7e41a97d0c6e0b254750cd430701b`, `ev_4280c47d02ab0f0b970041e64308fc44dcaa3be451193cb983a057a25ec77022`, `ev_4c3ec0879c4a7cdc021bf45a5957186965304abff238633d5f564a503343d4ac` | `/cover-letters`, `/cover-letter/write`, `/cover-letter/design`, `/job-tracker`, `/resume/ai-tools`, editor overflow menu |
| Dashboard & switcher | `ev_7a0d83387816f15df5f66c8f3ee2584341f64f45fffa77e786756e862dd19a79`, `ev_4310dbbc141b4b27597ee832fbc89757d30f2e3fc9f6073d59a9398ad7b71228` | Resume switcher, card menu on `/resumes` |
| Static JS bundle analysis | `ev_5c85ea1d02998c705ee013509dd3faf5875a3688d5f9ac8ee0621e4fa3736ae1` | `app.flowcv.com` SPA bundle (`index-*.js` parsed; `vendor-*.js` hit 30s per-script deadline) |

---

## 1. Architecture Overview & Route Map

- `[observed]` Marketing pages (`flowcv.com`) and the application SPA (`app.flowcv.com`) are hosted on separate origins, with static images and self-hosted fonts served from dedicated asset CDN origins (`assets.flowcvassets.com`, `prod.flowcvassets.com`).
- `[observed]` On initial visit to `app.flowcv.com/resumes`, the app checks auth via `GET /api/auth/init_user` (returning `{ success: true, data: { user: null, currentPlan: "free" }, error: "", code: 200 }` for guests) and fetches published templates from `GET /pubcache/published-resume-templates`.
- `[observed]` Primary client routes observed via navigation and static bundle route extraction:
  - **Marketing (`flowcv.com`)**: `/`, `/resume-templates`, `/resume-template/<slug>`, `/cover-letter-builder`, `/cover-letter-templates`, `/pricing`.
  - **App top-level (`app.flowcv.com`)**: `/resumes`, `/cover-letters`, `/job-tracker`, `/login`, `/signup`, `/forgot-password`, `/reset-password/:resetToken`, `/settings` *(static candidate; authenticated view not visited)*, `/pricing`, `/plans`.
  - **Resume editor (`app.flowcv.com/resume/*`)**:
    - `/resume/content` — section list + live preview
    - `/resume/content/edit/personal-details` — personal info form
    - `/resume/content/edit/:sectionId/:entryId` — individual entry form (e.g. `work/<uuid>`, `education/<uuid>`, `skill/<uuid>`)
    - `/resume/customization` — design & layout panel + live preview
    - `/resume/ai-tools` — Pro-gated AI tools hub
  - **Cover letter editor (`app.flowcv.com/cover-letter/*`)**:
    - `/cover-letter/write` (and `/cover-letter/write/edit/:section` static candidate)
    - `/cover-letter/design`
    - `/cover-letter/ai-tools`
  - **Other product routes in static bundle** *(out of EasyCV v1 scope)*: `/websites`, `/email-signatures`, `/org/*`, `/student-benefits`.

---

## 2. Template Gallery & Guest Onboarding

- `[observed]` Public gallery (`flowcv.com/resume-templates`) provides style category links (`Popular`, `Simple`, `Modern`, `Creative`, `Photo`, `Compact`, `First Job`) and deep-links individual templates.
- `[observed]` Visiting `app.flowcv.com/resumes` with no existing guest draft renders a template picker screen with filter toggles (`All Templates`, `Simple`, `Modern`, `Creative`), an `Import existing resume` button, a large grid of template cards, and a `Create resume now` CTA to start blank.
- `[observed]` Users can pick a template or start a blank resume, add/edit sections, customize styling, and edit a cover letter **without creating an account**.
- `[observed]` Once a guest creates a draft, returning to `/resumes` switches the view from the template picker to a `"My Resumes"` dashboard displaying the draft card (`Resume 1`, relative edit timestamp, page format `A4`) and a `New resume` button.

---

## 3. Resume Editor (`/resume/content`)

### Navigation & Chrome
- `[observed]` Persistent left/top navigation switches between `Overview` (`/resumes`), `Content` (`/resume/content`), `Customize` (`/resume/customization`), and `AI Tools` (`/resume/ai-tools`).
- `[observed]` Top action bar provides:
  - A document switcher (`Switch resume. Current: Resume 1`) exposing `Switch to <title>`, `Duplicate`, `More actions` (`Edit title`, `Delete`), and `Add Resume`.
  - Primary `Download` button.
  - Secondary overflow menu containing `Download via email` and `Get shareable link`.

### Sections & Entry Model
- `[observed]` Personal details sit in a dedicated top card (`Your name`, `Email`, `Phone`, `Address`, photo slot). Clicking it navigates to `/resume/content/edit/personal-details`, exposing:
  - Core fields: `Full name`, `Professional title`, `Photo`, `Email`, `Phone`, `Location` (`City, Country`).
  - Expandable optional fields (`Add details`): `LinkedIn`, `Website`, `Nationality`, `Date of Birth`, `Visa`, `Passport or Id`, `Availability`, plus `Show More`.
  - Footer actions: `Done` and `Show customizations for this section`.
- `[observed]` Clicking `Add Content` opens a modal with an `"Import resume"` banner at top followed by **15 section types**:
  1. `Summary`
  2. `Education`
  3. `Professional Experience` (`work`)
  4. `Skills` (`skill`)
  5. `Languages`
  6. `Certificates`
  7. `Interests`
  8. `Projects`
  9. `Courses`
  10. `Awards`
  11. `Organisations`
  12. `Publications`
  13. `References`
  14. `Declaration` (signature support)
  15. `Custom`
- `[observed]` Clicking a section card in `Add Content` creates the section with an initial UUID entry and routes directly to `/resume/content/edit/:sectionId/:entryId`.
- `[observed]` Observed entry form fields:
  - **Professional Experience (`work`)**: `Job Title`, `Employer` (combobox + optional `Link`), `Start Date` (`MM/YYYY`), `End Date` (`MM/YYYY`), `Location` (`City, Country`), `Description` (rich text).
  - **Education (`education`)**: `Degree`, `School` (+ optional `Link`), `Start Date` (`MM/YYYY`), `End Date` (`MM/YYYY`), `Location`, `Description` (rich text).
  - **Skills (`skill`)**: `Skill`, `Information / Sub-skills` (rich text), `Skill level` select dropdown.
  - `[unknown]` Exact fields of the remaining 12 section types were not individually opened in browser scenarios.
- `[observed]` Rich-text formatting toolbar in entry descriptions provides: `Bold`, `Italic`, `Underline`, `Bulleted list`, `Insert link`, and `Text alignment` (`Align left`, `Align center`, `Align right`, `Justify`).
- `[observed]` Section cards on `/resume/content` expose `Edit Heading`, `Add Entry`, `Delete section`, and entry-level click-to-edit + delete/visibility controls.

### Reordering, Undo, and Autosave
- `[observed]` Reordering is supported in the editor and design panel: `/resume/customization` contains `Change Section Layout`, and static bundle analysis identifies `hasManuallyResortedSectionOrder` and endpoint candidate `/api/resumes/save_entries_order`. `[unknown]` Exact drag-and-drop keyboard accessibility behavior was not exercised interactively.
- `[observed]` Guest autosave writes locally to `localStorage` under the key `flowcv-state` and persists across full page navigations without making server save XHR requests.
- `[inferred]` Authenticated autosave uses granular per-mutation REST endpoints, based on static bundle candidates: `/api/resumes/save_personal_details`, `/api/resumes/save_entry`, `/api/resumes/delete_entry`, `/api/resumes/save_entries_order`, `/api/resumes/save_section_name`, `/api/resumes/save_section_icon`, `/api/resumes/delete_section`, `/api/resumes/save_customization`, `/api/resumes/save_all_customizations`, `/api/resumes/apply_template`.
- `[observed]` No global editor Undo/Redo buttons appeared in the guest `/resume/content` toolbar. `[unknown]` Whether keyboard `Ctrl+Z` / authenticated undo history exists beyond rich-text editor undo and `/api/ai/tools/improve-writing/undo` was not observed.

---

## 4. Design / Customization Panel (`/resume/customization`)

`[observed]` The Customize view uses an anchor-linked navigation strip covering **14 control groups**:

| Group | Observed Controls |
|---|---|
| **Document** | `Language`, `Date Format` (e.g. `DD/MM/YYYY`), `Page Format` (`A4` default; Letter inferred) |
| **Templates** | One-click template thumbnails + `Browse templates` button |
| **Layout** | Column mode (`One`, `Two`, `Mix`) + `Change Section Layout` section-to-column ordering |
| **Font Size** | `Base Font Size` (`11pt` default) plus relative offsets: `Full Name` (`+8pt`), `Section Headings` (`+1pt`), `Entry Header` (`+0pt`) |
| **Spacing** | `Line Height` (`1.3` default), `Space Between Elements`, `Left & Right Margin` (`16mm` default), `Top & Bottom Margin` (`16mm` default) |
| **Entries** | `Structure` (`Full Width` vs `Columns`), `Date & Location Position` (`Right`, `Left`, `Split`), `Subtitle Placement` (`Try Same Line` vs `Below Title`), `Advanced settings` |
| **Headings** | 8 visual heading style options, `Capitalization` (`Capitalize`, `Uppercase`), `Icons` (`None`, `Outline`, `Filled`) |
| **Font** | Independent `Body Font` (default `Source Sans Pro`) and `Name Font` (`Same as body font`) across **35 self-hosted open-license fonts**: 14 Serif, 15 Sans, 6 Mono (loaded as WOFF2 from CDN) |
| **Colors** | `Color Area` (`Full Page`, `Header`, `Border`), mode (`Single` accent, `Multi` accent/text/bg, `Image` background with dark overlay), 16 preset swatches, and 10 per-element `Apply Accent Color` toggles (`Name`, `Job title`, `Headings`, `Headings line`, `Header icons`, `Dots/bars/bubbles`, `Dates`, `Entry title`, `Entry subtitle`, `Link icons`) |
| **Header** | `Header Text Alignment` (`Left`, `Center`), `Details Arrangement` (`Icon`, `Bullet`, `Bar`), `Icon Style` (7 variants: No Frame, Circle/Rounded/Square Filled or Outline), `Advanced Settings` |
| **Photo** | Contextual controls shown only after a photo is added |
| **Links** | `Underline`, `Blue color`, `Link icon`, `Advanced Settings` |
| **Footer** | `Page numbers`, `Email`, `Name`, `Advanced Settings` |
| **Sections** | Per-section overrides (`Section Customizations`) + `Create template` sharing |

---

## 5. Data-Model Shape

- `[observed]` Client state in guest mode is stored in a single `localStorage` entry (`flowcv-state`), while individual entries carry UUIDs in their edit URLs (`/resume/content/edit/:sectionId/:entryId`).
- `[inferred]` From observed UI forms, customization controls, static route strings (`layout.detailsPosition`, `entryLayout.colWidths`, `spacing.jobTitleFontSizePt`, `hasManuallyResortedSectionOrder`), and static API endpoints, a FlowCV resume document separates:
  1. **Metadata**: title, language, tags, timestamps, template reference.
  2. **Personal details**: core contact fields, optional photo, extensible key-value extra details.
  3. **Ordered sections & entries**: section type (`work`, `education`, `skill`, etc.), custom section heading/icon, ordered array of UUID-keyed entries with structured fields plus HTML/rich-text description.
  4. **Customization / design config**: page format, date format, column layout + section placement, relative typography scale, margins/spacing, color scheme + accent target flags, heading/header/link/footer styles, and per-section display overrides.
- `[observed]` FlowCV treats each resume as an independent document (`Resume 1`, duplicated via `Duplicate` or translated via `AI translate`); there is **no observed Master CV / provenance link** connecting tailored versions back to a canonical source entry.
- `[unknown]` Exact JSON field names and serialization format inside authenticated API payloads and `flowcv-state` (storage values are hashed by REA by design; authenticated API payloads were not captured).

---

## 6. Import Behavior

- `[observed]` Import entry points appear in two places: `"Import existing resume"` on the `/resumes` template picker and `"Import resume"` at the top of the editor's `Add Content` dialog.
- `[observed]` Clicking `"Import existing resume"` while unauthenticated opens a `"Sign up to import"` modal requiring a free account to upload a resume.
- `[inferred]` Static bundle analysis identifies a server-side endpoint candidate `/api/resumes/import_resume`, indicating resume parsing runs server-side rather than purely in the browser.
- `[unknown]` Supported input formats (PDF, DOCX, plain-text paste), extraction accuracy, and whether an explicit review/mapping step precedes saving are **not observed (requires authenticated account)**.

---

## 7. PDF Export Approach

- `[observed]` Clicking `Download` while unauthenticated triggers a `"Create account"` modal (Google or Email); no client-side Blob download or print dialog fires.
- `[observed]` Secondary export actions in the header overflow menu include `Download via email` and `Get shareable link`.
- `[inferred]` Static bundle analysis identifies server-side download endpoint candidates (`/api/resumes/download`, `/api/resumes/download_via_email`, `/api/letters/download`, `/api/letters/download_via_email`), indicating **server-side PDF generation** rather than client-side `window.print()` or jsPDF.
- `[unknown]` Server PDF rendering engine, exact `Content-Disposition` file naming convention, page-break behavior, and export latency are **not observed (requires authenticated account)**.

---

## 8. Sign-Up Wall, Dashboard & Account Management

- `[observed]` Sign-up gate timing: browsing templates, creating a resume, editing all content, customizing design, and creating/editing a cover letter require **no account**; `Download` and `Import` enforce account creation (`Continue with Google`, `Sign up with Email`, or `Login`).
- `[observed]` Free plan framing on `/resumes`: first resume is free forever; creating additional resumes displays an `"Upgrade your plan"` prompt.
- `[observed]` Dashboard card overflow menu on `/resumes` provides: `Edit title`, `Duplicate`, `AI translate Beta`, `Download`, `Delete`.
- `[inferred]` From static bundle candidates (`/settings`, `/api/users/change_email`, `/api/users/change_password`, `/api/auth/delete_account`, `/api/auth/resend_verification_email`, `/api/auth/reset_password`, `/api/users/update_email_notifications`), account settings cover email/password management, email verification/reset, notification preferences, and self-service account deletion.
- `[unknown]` What exact guest state survives sign-up, and the authenticated `/settings` UI layout, are **not observed (requires authenticated account)**.

---

## 9. Cover Letters, Job Tracker & AI Tools

### Cover Letters (`/cover-letters`, `/cover-letter/write`, `/cover-letter/design`)
- `[observed]` Mirrors the resume architecture: public template picker (`All Templates`, `Simple`, `Modern`, `Creative`, `New blank`), a guest-accessible `Content` editor with 6 structured blocks (`Sender details`, `Date`, `Recipient details`, `Subject`, `Body`, `Signature`), and a `Customize` view sharing the same margin, font, color, link, and footer controls as resumes.
- `[inferred]` Static endpoint candidate `/api/letters/copy_from_resume` indicates one-click reuse of sender/personal details from an existing resume.
- `[unknown]` Authenticated cover letter PDF download behavior was not observed.

### Job Tracker (`/job-tracker`)
- `[observed]` Publicly viewable shell labeled `"Available in Pro"` with an `"Upgrade your plan"` CTA. Displays: `Search jobs`, `Board view` / `Table view` toggle, 5 default status columns (`Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected`), per-column `Add job`, and `Add Column`.
- `[inferred]` Static endpoint candidates (`/api/trackers/all`, `/api/trackers/create`, `/api/trackers/save_columns`, `/api/trackers/delete_column`, `/api/trackers/save_card`, `/api/trackers/move_card`, `/api/trackers/delete_card`, `/api/trackers/upload_file`, `/api/trackers/delete_file`) indicate customizable board columns, drag-and-drop card moves, and document attachments.
- `[unknown]` Card detail fields, tasks/notes, and stats are **not observed (Pro-gated)**.

### AI Tools (`/resume/ai-tools` and Inline Editor Chips)
- `[observed]` FlowCV exposes a Pro-gated `AI Tools` tab (`Translate resume`, `Improve writing`, `Draft Cover Letter`, `Generate Summary`, `Check spelling & grammar`) plus inline entry chips (`Improve Writing`, `Suggest Content`, `Grammar Check`, `Shorter`, `AI Skill Suggestions`).
- `[unknown]` Interactive AI tool outputs are **not observed (Pro-gated)** and are out of scope for EasyCV due to EasyCV's No-AI hard rule.

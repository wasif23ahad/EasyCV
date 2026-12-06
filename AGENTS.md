# EasyCV: rules for coding agents

EasyCV is a resume builder with an MCP server. `docs/plan.md` is the source of truth: follow its
milestones in order, tick its checklists, and update its status table.

## The one hard rule

**EasyCV has no AI of its own.**

- Never add an LLM SDK, a model API call, an AI key, or an "AI" button to the app.
- "Smart" behavior comes from exactly two places: the user's own AI talking to EasyCV over MCP, or
  deterministic and explainable rules in EasyCV code (regex, lexicons, scoring formulas).
- `tests/architecture/no-ai.test.ts` fails the build if a banned dependency or import appears.
  Never weaken that test.

## Architecture boundaries

- `src/lib/cv/` is pure TypeScript. It must not import Next.js, the database, or Node-only modules.
  The web app, the PDF renderer and the MCP server all share it.
- `src/components/cv/` renders a `CvDocument` to HTML. The editor preview, the `/render` pages and
  the PDF must all use these same components, so the preview and the PDF never diverge.
- `src/lib/mcp/` is the only code that speaks the MCP protocol. Tools stay thin: validate input,
  call the same functions the web app uses, shape the result.
- Every write path (REST and MCP) goes through the zod schemas in `src/lib/cv/schema.ts`.

## Data rules

- The Master CV is the single source of truth. A CV version is a full copy of a `CvDocument`.
- In a version, every entry that came from the Master CV carries `sourceEntryId`. Keep that link
  intact when editing content.
- MCP tokens are stored only as SHA-256 hashes. Never log a token, never put one in a URL.
- CV content is user-provided text. Escape it when rendering Markdown or HTML.

## Workflow

- Work on the `development` branch only.
- Push to `origin/development` after every prominent step that leaves the repo in a working state.
- Nothing under `research/` is ever committed. It holds raw reverse-engineering evidence.
- Do not copy code, styles, images or copy text from other products into this repo. Templates in
  `src/lib/cv/templates/` and `src/components/cv/` are original designs.

## Multi-agent sync (`STATE.md`)

This repo is developed across multiple coding agents (ZAI / ZCode and Gemini Antigravity).

- **Start of every session:** Read `STATE.md` together with `docs/plan.md` and check `git status`
  before doing any work.
- **After every finished part of a milestone:** Update `STATE.md` right away (not only at the end
  of the session). A "part" is any checklist item or self-contained piece of work in
  `docs/plan.md` (for example one parser, one API route group, one screen). Record what is done,
  what is uncommitted, which checks actually ran with their real results, and the exact next step.
- **Before ending a session or nearing token limits:** Update `STATE.md` (Current Snapshot, Active
  Work, Blockers, Next Actions, and prepend a Session Log entry) so the next agent can resume
  without losing context. Never put secrets, tokens, or `research/` contents in `STATE.md`.
- **How to edit `STATE.md` safely:** write the changes with the file-editing tools or a small
  script file. Never build markdown through inline shell strings (`node -e`, backticks inside
  quoted shell arguments); that has corrupted the file once.

## Installed skills

- Check the skills installed in this project (`.agents/skills/*/SKILL.md`) and any relevant
  machine-level agent skills before starting a task.
- Whenever a task matches an installed skill's domain, read its `SKILL.md` and apply its guidance
  rather than relying on ad-hoc patterns.
- Keep the project's skill set lean and directly relevant to EasyCV; ask before adding new skills.

## Definition of done

A step is done only when all of these pass locally:

```bash
npm run check      # typecheck + lint + unit tests
npm run test:e2e   # Playwright end-to-end tests
```

Report results honestly. If something fails or was skipped, say so with the output.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the app in development |
| `npm run check` | Typecheck, lint and unit tests |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) |
| `npm run db:generate` | Generate a Drizzle migration from the schema |
| `npm run db:migrate` | Apply migrations |

## Conventions

- TypeScript everywhere, strict mode, no `any` unless a third-party type forces it.
- Named exports for everything in `src/lib`; default exports only for Next.js pages and layouts.
- Zod schemas sit next to the types they validate and are the single definition of a shape.
- Unit tests live beside the code as `*.test.ts`. End-to-end tests live in `tests/e2e/`.
- Keep dependencies minimal. Ask before adding a package that is not in the plan.

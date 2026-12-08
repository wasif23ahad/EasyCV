# EasyCV

A resume builder with one **Master CV** as the single source of truth, a live-preview editor with
templates, PDF export, cover letters and a job tracker.

EasyCV has no AI of its own. Instead it ships an **MCP server**: you create a token in your
account, connect any MCP-capable AI, and that AI reads your Master CV, scores and tailors it
against a job description using EasyCV's CV-making policy, saves the result as a CV version in
your account, and echoes the CV text into the chat.

## Status

The v1 builder, MCP server, import, cover letters and job tracker are implemented.
The template collection includes 24 original layouts, with dedicated starting points for
Bangladesh, USA, Canada, Ireland, Australia and remote applications. Progress and verification
are tracked in [`docs/plan.md`](docs/plan.md); regional guidance is in
[`docs/regional-formats.md`](docs/regional-formats.md).

## Stack

Next.js (App Router), TypeScript, Postgres with Drizzle, Tailwind CSS with shadcn/ui, Playwright
for PDF rendering.

## Branching

All work happens on `development`. `main` receives only reviewed merges.

## For coding agents

Read [`AGENTS.md`](AGENTS.md) before changing anything.

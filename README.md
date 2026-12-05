# EasyCV

A resume builder with one **Master CV** as the single source of truth, a live-preview editor with
templates, PDF export, cover letters and a job tracker.

EasyCV has no AI of its own. Instead it ships an **MCP server**: you create a token in your
account, connect any MCP-capable AI, and that AI reads your Master CV, scores and tailors it
against a job description using EasyCV's CV-making policy, saves the result as a CV version in
your account, and echoes the CV text into the chat.

## Status

In development. Nothing here is usable yet. Progress is tracked in [`docs/plan.md`](docs/plan.md).

## Stack

Next.js (App Router), TypeScript, Postgres with Drizzle, Tailwind CSS with shadcn/ui, Playwright
for PDF rendering.

## Branching

All work happens on `development`. `main` receives only reviewed merges.

## For coding agents

Read [`AGENTS.md`](AGENTS.md) before changing anything.

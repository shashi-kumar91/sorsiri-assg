# SIA — Sorsiri Brand Intelligence Workspace

A full-stack, AG-UI-powered AI chat workspace built for the **Sorsiri Software Development Intern** assignment.

> **Core idea:** SIA reads a living, two-way **Brand Memory**, streams typed **AG-UI** events and tool calls over SSE, applies narrow **RFC 6902 `STATE_DELTA`** updates to a live artifact preview, and keeps the human as the source of truth—with inline approval, versioning, diffing, and PostgreSQL persistence.

For the full engineering & UX thinking document, read **[THINKING.md](./THINKING.md)** (and visit **`/architecture`** inside the running app for the live interactive memo with runtime status). For detailed setup instructions, see **[SETUP.md](./SETUP.md)**.

---

## Key Capabilities

- **Calm, unified chat workspace** — Single 52px header, collapsible 260px warm-alabaster rail, and three cohesive layout modes (**Split**, **Focus**, **Canvas**) sharing one state contract.
- **Two-way AG-UI shared state (`POST /api/ag-ui`)** — Validates `RunAgentInput` and `SharedState` with Zod (HTTP `422` on invalid payloads), streams `RUN_STARTED`, `STATE_SNAPSHOT`, `STEP_*`, `TOOL_CALL_*`, `STATE_DELTA`, `TEXT_MESSAGE_*`, `CUSTOM`, `RUN_FINISHED`, and recoverable `RUN_ERROR` events over SSE.
- **Flexible server-side engine** (never exposes keys to the browser):
  1. **Companion FastAPI + Pydantic AI 2.x** (`backend/app/main.py` using `AGUIAdapter.dispatch_request()` and `StateDeps[SharedState]`) via `PYDANTIC_AGUI_URL`.
  2. **Direct server-side LLM adapters** (Gemini, OpenAI, OpenRouter, Anthropic, Groq) with structured tool calling and automatic OpenRouter fallback (`OPENROUTER_MODEL`) when configured in `.env`.
  3. **Built-in deterministic AG-UI engine** (default when no API key is set, transparently labeled in the UI) so every flow—streaming, tools, memory updates, HITL approvals, voice checks, and error recovery—works immediately out of the box.
- **Living Brand Memory (Global OS & Presence OS)** — Separate persisted profiles, 3-tab editor (`Identity & story`, `Voice & vocabulary`, `Audience & markets`), completeness indicator, `Updated by SIA` provenance, tag editors, and reset-to-defaults.
- **Human-in-the-loop (HITL) safety** — Narrow updates (e.g., `voice`, `audience`, `wordsAvoid`, `markets`) apply immediately with a `Before → After` card and one-click **Undo**. Core identity changes (`name`, `positioning`, `description`) pause on an **Approve / Reject** card.
- **Four format-aware artifact renderers** — **LinkedIn**, **X** (with live 280-character budget), **Website section**, and **Hiring note**, plus direct inline editing, live **Brand Voice Guardrail** (preferred/avoided vocabulary + one-click *Fix with SIA*), and Markdown export.
- **Versioned Output Library** — Search, scope/format/status/starred filters, rename, approve, duplicate (`v+1`), **line-level version compare**, export, delete/clear with Undo, and open in workspace.
- **Durable PostgreSQL persistence (Drizzle ORM)** — `brand_profiles`, `conversations` (with pin, rename, full-text search across titles & messages, and **branch-on-edit**), `messages`, `outputs`, `agent_runs`, and `workspace_meta`.
- **Keyboard & accessibility** — `⌘K` / `Ctrl+K` command palette, focus-trapped modals with focus restoration, `Escape` to close, `prefers-reduced-motion`, file attachments (reads `.txt`/`.md`/`.csv`/`.json` excerpts; encodes images/PDFs for multimodal providers), and Web Speech API dictation where supported.

---

## Quick Start

For full setup, environment options, verification commands, and troubleshooting, see **[SETUP.md](./SETUP.md)**.

```bash
git clone https://github.com/shashi-kumar91/sorsiri-assg.git
cd sorsiri-assg
npm install
npm run dev
```

Open `http://localhost:3000` (and `http://localhost:3000/architecture` for the documented engineering memo). On first run, the app creates a persistent local PostgreSQL database with PGlite under `.local/` and seeds the workspace automatically. No PostgreSQL server, Docker, or WSL setup is required.

To use an existing PostgreSQL server instead, set `DATABASE_URL` in `.env`, apply the schema with `npx drizzle-kit push`, and restart the app.
Use `npm run dev:external` for development or `npm run start:external` for production with that server; the default `dev` and `start` commands launch the local PGlite database.

### Optional: Live LLM, OpenRouter Fallback & Companion Pydantic AI Backend

Copy `.env.example` to `.env` (never commit `.env` or share API keys publicly) and set a provider key (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GROQ_API_KEY`). When using Gemini or another primary provider, setting `OPENROUTER_API_KEY` (and optional `OPENROUTER_MODEL`, defaulting to `nvidia/nemotron-3.5-lightning:free`) enables automatic fallback if the primary provider fails.

To run the companion FastAPI + Pydantic AI service:

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Then optionally set `PYDANTIC_AGUI_URL=http://127.0.0.1:8000/ag-ui` in `.env` and restart Next.js.

### Verification

```bash
npm run typecheck
npm run lint
.\.venv\Scripts\python.exe -m pytest backend/tests/test_main.py -v   # or pytest on macOS/Linux
```

---

## Project Structure

```text
src/
  app/
    page.tsx                 # SSR-hydrated SIA workspace
    architecture/page.tsx    # Engineering & UX memo
    api/
      ag-ui/                 # SSE AG-UI endpoint + /health
      bootstrap/             # Initial workspace payload
      brand/                 # Brand memory GET/PATCH + /reset
      conversations/         # CRUD, search, messages, runs
      outputs/               # Versioned artifact CRUD
      workspace/reset/       # Restore seeded Sorsiri workspace
      health/                # Platform DB healthcheck
  components/                # Sidebar, ChatPane, WorkbenchPane, ArtifactRenderer, modals
  db/                        # Drizzle schema, pool, idempotent seed
  hooks/useWorkspace.ts      # AG-UI SSE + PostgreSQL state orchestrator
  lib/                       # Types, Zod schemas, defaults, utils, AG-UI engine & client
backend/
  app/main.py                # FastAPI + Pydantic AI 2.x AGUIAdapter backend
  tests/test_main.py         # Keyless FastAPI/AG-UI contract tests
```

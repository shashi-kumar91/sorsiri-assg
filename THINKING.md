# Engineering & UX Thinking — SIA (Sorsiri Brand Intelligence Workspace)

> *"We care about your engineering approach and how you think about the user experience, as much as the finished thing. Document your thinking."*

This document explains the product, UX, and systems decisions behind **SIA**—both in how the interface feels to use and how the **AG-UI + Pydantic AI + PostgreSQL** architecture keeps human intent as the source of truth.

*(An interactive version of this memo—with live runtime status and database counts—is also built into the app at `/architecture`.)*

---

## 1. Product Framing: Why "Living Brand Memory" Instead of a Generic Chatbot

Most AI chat interfaces treat every conversation as a blank slate, forcing users to re-paste brand tone, positioning, audience, and forbidden buzzwords every time they open a new thread or switch channels.

Rather than building a generic demo (weather, recipes, or a single prompt-response box), I grounded the workspace in Sorsiri's domain model:
- **Presence OS (individuals / founders)** vs. **Global OS (companies / multi-market teams)** as separate persisted profiles in PostgreSQL.
- **Channel & Market as first-class state** (`LinkedIn`, `X`, `Website section`, `Hiring note` × `Global`, `India`, `United Kingdom`, `United States`, `UAE`) rather than free-text afterthoughts.
- **Canonical artifacts over chat walls:** When the agent creates or revises content, it updates `/workspace/draft` via typed state deltas and leaves the chat message concise, linking the user directly to the formatted artifact.

---

## 2. UX & Interaction Design Decisions

### A. Calm Spatial Hierarchy ("One Header, Three Modes, One Grammar")
- **Single `52px` header + quiet `260px` sidebar rail:** Avoids stacked toolbars, duplicate controls, and floating badge clutter so reading and editing remain primary.
- **Three layout modes sharing one state contract:**
  - **Split** — chat + live artifact side by side for collaborative iteration.
  - **Focus** — chat-first for brainstorming and memory updates.
  - **Canvas** — artifact-first for reviewing, direct editing, voice checks, and version diffing.
  Switching modes never resets messages, drafts, or active runs.

### B. Progressive Disclosure & Transparent Agent Activity
- Users should see *what* the agent did without being flooded by raw JSON dumps.
- Inside each assistant turn, `Run activity` renders collapsible step progress (`STATE_SNAPSHOT`, `STEP_STARTED`/`STEP_FINISHED`), tool invocations (`read_brand_memory`, `update_workspace_brief`, `update_draft`, `validate_brand_voice`, `google_search`, `openrouter_web_search`), and cited web sources when search is used.

### C. Calibrated Human-in-the-Loop (HITL) Safety
Not every AI state mutation carries the same risk, so I split brand-memory updates into two tiers:
1. **Low-risk / narrow updates** (`voice`, `audience`, `products`, `offers`, `wordsUse`, `wordsAvoid`, `markets`): Applied immediately via `STATE_DELTA` with an inline `Before → After` card, `Updated by SIA` provenance, and **one-click Undo**.
2. **Core identity updates** (`name`, `positioning`, `description`): The agent **pauses** and emits a `CUSTOM` `MEMORY_PROPOSAL` event, rendering an inline **Approve / Reject** card. Nothing overwrites core brand identity without explicit human confirmation.

### D. Guardrails, Direct Manipulation & Error Recovery
- **Live Brand Voice Guardrail:** Evaluates preferred/avoided vocabulary and platform limits (e.g., X's 280-character budget) in real time and offers a one-click **Fix with SIA** action.
- **Versioned Output Library & Branch-on-Edit:** Editing an earlier user message branches cleanly; saving revisions creates `v1`, `v2`, … records with line-level version diffing, starring, approval state, Markdown export, and delete-with-undo.
- **Non-destructive errors:** A failed run (`RUN_ERROR`) preserves the user's message, active brief, and existing draft and exposes a one-click **Retry** instead of wiping state.
- **Keyboard & accessibility:** `⌘K` / `Ctrl+K` command palette, focus-trapped modals with focus restoration, `Escape` dismissal, and `prefers-reduced-motion` support.

### E. Visual & Typographic Restraint
- Warm alabaster canvas (`#F5F4F0`), crisp white surfaces, and a single deep-pine accent (`#1B3B32`) keep visual hierarchy calm.
- Three disciplined font roles: **Inter** (UI & prose), **Newsreader** (editorial headlines & website section previews), and **JetBrains Mono** (AG-UI protocol events, diffs, and JSON patches).

---

## 3. Engineering & Protocol Architecture

### A. AG-UI as the Clean Seam (`POST /api/ag-ui`)
The UI renders from a single typed AG-UI SSE event stream (`RUN_STARTED`, `STATE_SNAPSHOT`, `STEP_*`, `TOOL_CALL_*`, `STATE_DELTA`, `CUSTOM`, `TEXT_MESSAGE_*`, `RUN_FINISHED`, `RUN_ERROR`), regardless of which backend produced it:

1. **Companion FastAPI + Pydantic AI 2.x (`backend/app/main.py`):**
   - Uses `AGUIAdapter.dispatch_request()` and `StateDeps[SharedState]`.
   - Enforces a 25 MB request-size middleware (`HTTP 413`), strict Pydantic `SharedState` modeling, and matching tools (`update_workspace_brief`, `update_draft`, `update_brand_memory`, `update_brand_memory_list`, `propose_brand_memory_change`).
2. **Direct Server-Side Provider Adapters (`src/lib/ag-ui/engine.ts`):**
   - Supports Gemini (including `google_search` grounding), OpenAI, OpenRouter (including `openrouter_web_search`), Anthropic, and Groq—with all keys kept strictly server-side (`process.env`).
   - **Automatic OpenRouter Fallback (`resolveFallbackEngineConfig`):** If a primary provider fails before producing output (e.g., `403` billing restriction or `429` quota exhaustion on Gemini) and `OPENROUTER_API_KEY` is present, `runLiveProviderAgUi` emits an updated `ENGINE_META` event, closes any failed search step cleanly, and completes the run via OpenRouter (`OPENROUTER_MODEL`, defaulting to `nvidia/nemotron-3.5-lightning:free`).
3. **Deterministic Built-In AG-UI Engine:**
   - Runs automatically when no provider keys are configured (and is transparently labeled in the UI), so reviewers can test streaming, RFC 6902 deltas, HITL proposals, voice checks, and simulated error recovery immediately offline.

### B. Validation, Security & Persistence Boundaries
- **Input validation at the boundary:** `RunAgentInput` and `SharedState` are validated with Zod on Next.js (`HTTP 422` with structured field issues on invalid payloads) and Pydantic on FastAPI, plus a 25 MB body limit.
- **Safe RFC 6902 Patching:** The client JSON Patch applicator strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`) before applying `STATE_DELTA` ops.
- **Zero-setup PostgreSQL:** Drizzle ORM manages 6 normalized tables (`brand_profiles`, `conversations`, `messages`, `outputs`, `agent_runs`, `workspace_meta`). Locally it boots an embedded persistent PostgreSQL via **PGlite** (`.local/pglite-db`), while setting `DATABASE_URL` switches cleanly to any external PostgreSQL server.

---

## 4. Trade-offs & What Comes Next for Production

| Area | Built & Verified Today | Deliberate Trade-off / Next for Production |
| :--- | :--- | :--- |
| **Database & Zero-Setup DX** | Embedded PGlite + Drizzle ORM so `npm run dev` works without Docker/Postgres. | Swap `DATABASE_URL` to managed Postgres + add multi-tenant auth, workspace RBAC, and cursor pagination. |
| **AG-UI Streaming & Resilience** | SSE streaming, Zod/Pydantic validation, `AbortController` cancel, automatic OpenRouter fallback, recoverable `RUN_ERROR`. | Persist stream chunks to Redis/event log for reconnect-and-replay cursors and durable multi-step checkpoints. |
| **Web Search & Cost Controls** | Grounded search via Gemini `google_search` or OpenRouter `web` plugin with explicit source citations. | Both search backends depend on provider billing/quota; production would add a dedicated search provider + per-tenant rate/cost telemetry. |
| **Testing** | TypeScript (`tsc --noEmit`), ESLint, and keyless FastAPI/Pydantic AI contract tests (`pytest backend/tests/test_main.py`). | Add Playwright end-to-end UI tests and structured LLM tool-calling evals across providers. |

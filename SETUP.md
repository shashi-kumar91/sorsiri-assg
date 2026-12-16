# Setup & Run Guide — SIA (Sorsiri Brand Intelligence Workspace)

This guide covers everything needed to set up, configure, run, and verify both the **Next.js frontend (with PostgreSQL/PGlite)** and the **companion FastAPI + Pydantic AI backend**.

---

## 1. Prerequisites

- **Node.js** 20+ (tested on Node 24) and **npm** 10+
- **Python** 3.11+ (tested on Python 3.13) — required only if running the companion FastAPI + Pydantic AI backend or `pytest` suite
- **Git**

> **No PostgreSQL installation required:** `npm run dev` automatically starts a persistent local PostgreSQL database via **PGlite** under `.local/pglite-db` and pushes the Drizzle schema on startup.

---

## 2. Clone & Install Frontend Dependencies

```bash
git clone https://github.com/shashi-kumar91/sorsiri-assg.git
cd sorsiri-assg
npm install
```

### Start the Frontend (Quick Start — Zero Keys Needed)

```bash
npm run dev
```

Open:
- Workspace UI: `http://localhost:3000`
- Engineering & UX Memo: `http://localhost:3000/architecture`
- Healthcheck: `http://localhost:3000/api/health` and `http://localhost:3000/api/ag-ui/health`

Without any API keys, `POST /api/ag-ui` runs on the built-in deterministic AG-UI engine so streaming, tool calls, memory proposals, voice guardrails, and versioned outputs all work out of the box.

---

## 3. Environment Configuration (`.env`)

Copy `.env.example` to `.env`:

**macOS / Linux:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

### Supported Variables

| Variable | Purpose | Example |
| :--- | :--- | :--- |
| `AI_MODEL` | Primary server-side model (`provider:model`) | `google:gemini-3.5-flash-lite` or `openrouter:nvidia/nemotron-3.5-lightning:free` |
| `GEMINI_API_KEY` | Google Gemini API key (supports `google_search` grounding) | `AIza...` / `AQ...` |
| `OPENROUTER_API_KEY` | OpenRouter API key | `sk-or-v1-...` |
| `OPENROUTER_MODEL` | Fallback OpenRouter model if primary provider fails | `nvidia/nemotron-3.5-lightning:free` |
| `OPENAI_API_KEY` | Optional OpenAI API key (`AI_MODEL=openai:gpt-4o-mini`) | `sk-...` |
| `ANTHROPIC_API_KEY` | Optional Anthropic API key (`AI_MODEL=anthropic:claude-sonnet-4-5`) | `sk-ant-...` |
| `GROQ_API_KEY` | Optional Groq API key (`AI_MODEL=groq:llama-3.3-70b-versatile`) | `gsk_...` |
| `PYDANTIC_AGUI_URL` | Optional proxy URL to route `POST /api/ag-ui` to FastAPI | `http://127.0.0.1:8000/ag-ui` |
| `DATABASE_URL` | Optional external PostgreSQL connection string | `postgresql://postgres:postgres@127.0.0.1:5432/app_db` |
| `FRONTEND_ORIGINS` | Allowed CORS origins for the FastAPI backend | `http://localhost:3000,http://127.0.0.1:3000` |

### Automatic OpenRouter Fallback
If a primary provider (for example `google:gemini-3.5-flash-lite`) fails due to quota (`429`), billing/permissions (`403`), or transient errors—and `OPENROUTER_API_KEY` is configured—the Next.js AG-UI engine automatically falls back to `OPENROUTER_MODEL` (defaulting to `nvidia/nemotron-3.5-lightning:free`) and emits an updated `ENGINE_META` event.

> **Note on live web research:** Web-research prompts trigger Gemini Google Search grounding (`google_search`) or OpenRouter's `web` plugin. OpenRouter's `web` plugin requires OpenRouter credits even when paired with a `:free` text model, and Gemini search requires an active Gemini key with available quota.

---

## 4. Companion FastAPI + Pydantic AI Backend (`port 8000`)

### Windows (PowerShell)

```powershell
# Create virtual environment (use your installed Python path if "python" hits the Microsoft Store alias)
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt

# Start the FastAPI + Pydantic AI server
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Verify the backend health endpoint:
- `GET http://127.0.0.1:8000/health`

To proxy `POST /api/ag-ui` from Next.js directly to FastAPI instead of using the Next.js TypeScript adapters, set this in `.env` and restart Next.js:
```env
PYDANTIC_AGUI_URL=http://127.0.0.1:8000/ag-ui
```
*(Note: `backend/app/main.py` checks provider keys for `google`/`google-gla`, `openai`, `anthropic`, and `groq`.)*

---

## 5. Using an External PostgreSQL Server (Optional)

Instead of the bundled PGlite database:
1. Set `DATABASE_URL` in `.env`.
2. Push the schema:
   ```bash
   npx drizzle-kit push
   ```
3. Start the frontend without PGlite:
   ```bash
   npm run dev:external
   ```

---

## 6. Verification & Tests

Run typechecking, linting, production build, and backend tests:

```bash
# Frontend checks
npm run typecheck
npm run lint
npm run build

# Backend contract tests (keyless; mocks / exercises Pydantic AI TestModel + FastAPI)
.venv/bin/pytest backend/tests/test_main.py -v   # macOS/Linux
.\.venv\Scripts\python.exe -m pytest backend/tests/test_main.py -v   # Windows
```

---

## 7. Troubleshooting

- **`EADDRINUSE: address already in use 127.0.0.1:5432` on `npm run dev`:** Another `pglite-server` or PostgreSQL instance is already listening on port `5432`. Stop the existing process or run `npm run dev:external` if using an external Postgres server on `5432`.
- **Windows `Program 'python.exe' failed to run`:** Windows' Microsoft Store app execution alias may intercept `python`. Use your full Python interpreter path (e.g., `%LOCALAPPDATA%\Programs\Python\Python313\python.exe -m venv .venv`) and invoke `.\.venv\Scripts\python.exe`.
- **OpenRouter `402` on research prompts:** Prompts matching web-research keywords invoke OpenRouter's paid `web` plugin. Use a billed Gemini key (`google:gemini-3.5-flash-lite`) or add OpenRouter credits for live web search; regular chat, drafting, and tool calls work at `$0` on `:free` models like `nvidia/nemotron-3.5-lightning:free`.

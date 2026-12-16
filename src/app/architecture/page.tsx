import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Database, GitBranch, Layers, ShieldCheck, Workflow } from "lucide-react";
import { SiaMark } from "@/components/SiaMark";
import { ensureSeeded, getDbCounts } from "@/db/seed-data";
import { resolveEngineConfig } from "@/lib/ag-ui/protocol";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Architecture & UX Notes — SIA by Sorsiri",
  description: "Engineering approach, AG-UI shared-state contract, UX decisions, and production roadmap for the Sorsiri assignment.",
};

async function getSnapshot() {
  const engine = resolveEngineConfig();
  try {
    await ensureSeeded();
    const counts = await getDbCounts();
    return { engine, dbOk: true, counts };
  } catch {
    return { engine, dbOk: false, counts: null };
  }
}

export default async function ArchitecturePage() {
  const { engine, dbOk, counts } = await getSnapshot();

  const researchRows = [
    {
      signal: "SIA carries context, voice, and ideas across every step",
      decision: "A persistent, two-way Brand Memory (14 structured fields) is validated and passed into every AG-UI run—never buried inside a one-off prompt.",
    },
    {
      signal: "Presence OS (individuals) vs. Global OS (businesses)",
      decision: "Separate persisted brand profiles in PostgreSQL with an instant switcher in the sidebar and Brand Memory editor, plus mode-matched templates.",
    },
    {
      signal: "Global OS adapts messages across platforms and markets",
      decision: "Format (LinkedIn, X, Website, Hiring) and Market (Global, India, UK, US, UAE) are first-class state fields with dedicated preview renderers and regional cues.",
    },
    {
      signal: "A living system, not a one-click generator",
      decision: "Outputs are versioned records (v1, v2…) with direct editing, line-level version diffing, approval, starring, Markdown export, and delete-with-undo.",
    },
    {
      signal: "The human stays the source of truth",
      decision: "Narrow memory edits show a Before → After card with one-click Undo; core identity fields (name, positioning, description) pause for explicit human approval.",
    },
  ];

  const roadmapRows = [
    {
      area: "Persistence & threads",
      done: "PostgreSQL + Drizzle ORM for brand profiles, conversations, messages, versioned outputs, and AG-UI run history; server-side search across titles and message bodies; branch-on-edit.",
      next: "Multi-tenant authentication, workspace RBAC, retention policies, and cursor pagination for large histories.",
    },
    {
      area: "AG-UI transport",
      done: "Real SSE POST /api/ag-ui with Zod-validated RunAgentInput (HTTP 422 on invalid state), RFC 6902 STATE_DELTA, AbortController cancellation, and recoverable RUN_ERROR + Retry.",
      next: "Durable run replay via Redis/event log, WebSocket/reconnect cursor, and multi-step interrupt-resume checkpoints.",
    },
    {
      area: "Model & Pydantic AI",
      done: "Companion FastAPI + Pydantic AI 2.x AGUIAdapter (backend/app/main.py), native server-side Gemini/OpenAI/OpenRouter/Anthropic/Groq tool adapters with automatic OpenRouter fallback, cited Gemini or OpenRouter web search for research requests, and an honestly labeled built-in engine.",
      next: "Provider-specific rate limiting, token/cost telemetry, structured eval suite, and multi-turn custom-tool result loops.",
    },
    {
      area: "Brand safety & UX",
      done: "Live voice guardrail (preferred/avoided terms + X 280-char budget), HITL approval for core identity changes, 3 unified layouts (Split/Focus/Canvas), ⌘K palette, focus-trapped modals.",
      next: "Reviewed regional style-guide rule packs, team comment/review workflow, and object storage for binary attachments.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DE] bg-[#FAF9F6]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[56px] max-w-4xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#3F3F46] transition hover:text-[#18181B]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to workspace
          </Link>
          <div className="flex items-center gap-2">
            <SiaMark size="sm" />
            <span className="text-[13px] font-semibold tracking-[-0.01em]">SIA · Engineering Memo</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        {/* Hero */}
        <div className="overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white shadow-[0_1px_3px_rgba(24,24,27,0.04)]">
          <div className="relative h-44 w-full sm:h-52">
            <Image
              src="/images/sorsiri-editorial.png"
              alt="Minimalist editorial paper and deep pine ceramic slab"
              fill
              priority
              className="object-cover object-center"
              sizes="(max-width: 896px) 100vw, 896px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" />
          </div>
          <div className="relative -mt-6 px-6 pb-8 sm:px-10">
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#1B3B32]">
              Sorsiri · Software Development Intern Assignment
            </p>
            <h1 className="mt-2.5 font-serif text-[34px] font-normal leading-[1.15] tracking-[-0.02em] text-[#18181B] sm:text-[42px]">
              Designing a calm, stateful AI chat interface around AG-UI.
            </h1>
            <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.68] text-[#52525B]">
              Prepared by <span className="font-medium text-[#18181B]">Shashi Kumar</span>. The core thesis is simple:
              a modern brand assistant should not be a chatbot that pastes walls of text into a scrollbox. It should
              share one validated state object with the user, expose its tool work progressively, and keep human
              judgment as the final authority.
            </p>

            {/* Live runtime strip */}
            <div className="mt-6 grid gap-3 border-t border-[#ECEAE4] pt-5 sm:grid-cols-3">
              <div>
                <p className="text-[11.5px] font-medium text-[#71717A]">Active AG-UI runtime</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#18181B]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#166534]" />
                  {engine.provider}
                </p>
                <p className="font-mono text-[11px] text-[#71717A]">{engine.model}</p>
              </div>
              <div>
                <p className="text-[11.5px] font-medium text-[#71717A]">Persistence layer</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#18181B]">
                  <Database className="h-3.5 w-3.5 text-[#1B3B32]" />
                  {dbOk ? "PostgreSQL · Drizzle" : "Connecting"}
                </p>
                <p className="text-[11.5px] text-[#71717A]">
                  {counts
                    ? `${counts.conversations} threads · ${counts.messages} msgs · ${counts.outputs} outputs`
                    : "6 normalized tables"}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-medium text-[#71717A]">Protocol contract</p>
                <p className="mt-0.5 text-[13.5px] font-semibold text-[#18181B]">AG-UI SSE + RFC 6902</p>
                <p className="text-[11.5px] text-[#71717A]">Zod &amp; Pydantic AI StateDeps</p>
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Product Research */}
        <section className="mt-14">
          <h2 className="font-serif text-[26px] font-normal tracking-[-0.015em] text-[#18181B]">
            1. Company research → product decisions
          </h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#52525B]">
            Rather than building a generic recipe or weather demo, the interface is grounded in Sorsiri’s actual
            product vocabulary—<strong>SIA</strong>, <strong>Presence OS</strong>, and <strong>Global OS</strong>.
          </p>
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white">
            <table className="w-full border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[#EAE8E2] bg-[#FAF9F6] text-[12px] font-semibold text-[#52525B]">
                  <th className="px-5 py-3 sm:w-[38%]">Sorsiri principle</th>
                  <th className="px-5 py-3">Implementation in this workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE9]">
                {researchRows.map((row) => (
                  <tr key={row.signal} className="align-top">
                    <td className="px-5 py-3.5 font-medium text-[#18181B]">{row.signal}</td>
                    <td className="px-5 py-3.5 leading-relaxed text-[#52525B]">{row.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: Architecture Diagram */}
        <section className="mt-14">
          <h2 className="font-serif text-[26px] font-normal tracking-[-0.015em] text-[#18181B]">
            2. AG-UI &amp; two-way shared state architecture
          </h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#52525B]">
            The seam that matters is the typed AG-UI event stream. The React workspace renders identically whether
            events originate from the companion <strong>FastAPI + Pydantic AI</strong> server, a live server-side LLM
            provider (Gemini, OpenAI, OpenRouter, Anthropic, Groq—with automatic OpenRouter fallback), or the
            deterministic built-in AG-UI engine.
          </p>

          <div className="mt-5 grid gap-3 rounded-2xl border border-[#E6E4DE] bg-white p-6 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-center">
            <div className="rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] p-4">
              <p className="font-mono text-[11px] font-medium text-[#1B3B32]">CLIENT · REACT 19</p>
              <p className="mt-1 text-[14px] font-semibold text-[#18181B]">Unified Workspace</p>
              <ul className="mt-2 space-y-1 text-[12.5px] text-[#52525B]">
                <li>• ChatPane + Composer</li>
                <li>• Live Artifact / State with inline chat activity</li>
                <li>• RFC 6902 patch applicator</li>
                <li>• Optimistic UI + Undo</li>
              </ul>
            </div>

            <div className="flex flex-col items-center justify-center py-1 text-[#71717A]">
              <span className="font-mono text-[10px]">RunAgentInput</span>
              <ArrowRight className="my-0.5 h-4 w-4 rotate-90 md:rotate-0" />
              <span className="font-mono text-[10px]">SSE Events</span>
            </div>

            <div className="rounded-xl border border-[#C8D7D1] bg-[#F3F7F5] p-4">
              <p className="font-mono text-[11px] font-medium text-[#1B3B32]">POST /api/ag-ui</p>
              <p className="mt-1 text-[14px] font-semibold text-[#18181B]">Validated Gateway</p>
              <ul className="mt-2 space-y-1 text-[12.5px] text-[#3F3F46]">
                <li>• 25 MB limit + Zod (422)</li>
                <li>• Proxy → Pydantic AI</li>
                <li>• Live LLM tool adapters</li>
                <li>• Built-in offline engine</li>
              </ul>
            </div>

            <div className="flex flex-col items-center justify-center py-1 text-[#71717A]">
              <span className="font-mono text-[10px]">Drizzle ORM</span>
              <ArrowRight className="my-0.5 h-4 w-4 rotate-90 md:rotate-0" />
              <span className="font-mono text-[10px]">REST API</span>
            </div>

            <div className="rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] p-4">
              <p className="font-mono text-[11px] font-medium text-[#1B3B32]">POSTGRESQL</p>
              <p className="mt-1 text-[14px] font-semibold text-[#18181B]">Durable State</p>
              <ul className="mt-2 space-y-1 text-[12.5px] text-[#52525B]">
                <li>• brand_profiles (2 modes)</li>
                <li>• conversations + branches</li>
                <li>• messages + HITL proposals</li>
                <li>• outputs (v1, v2…) + runs</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E6E4DE] bg-white p-5">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#18181B]">
                <Workflow className="h-4 w-4 text-[#1B3B32]" />
                Agent → UI updates
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525B]">
                Tools emit narrow <code className="rounded bg-[#F4F3EF] px-1 font-mono text-[12px]">STATE_DELTA</code>{" "}
                patches (for example <code className="rounded bg-[#F4F3EF] px-1 font-mono text-[12px]">replace /workspace/draft</code>{" "}
                or <code className="rounded bg-[#F4F3EF] px-1 font-mono text-[12px]">replace /brand/voice</code>). The
                assistant never dumps the full draft twice into the chat; it summarizes the change and links an inline
                artifact card to the single canonical record.
              </p>
            </div>
            <div className="rounded-xl border border-[#E6E4DE] bg-white p-5">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#18181B]">
                <ShieldCheck className="h-4 w-4 text-[#1B3B32]" />
                UI → Agent &amp; safety boundary
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525B]">
                Manual edits to the draft, brief, or brand memory sync to PostgreSQL and are serialized fresh into{" "}
                <code className="rounded bg-[#F4F3EF] px-1 font-mono text-[12px]">SharedState</code> on the next turn.
                Prototype-pollution keys are stripped in the JSON Patch applicator, and core identity edits pause on an
                inline <strong>Approve / Reject</strong> card.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: UX & Visual Craft */}
        <section className="mt-14">
          <h2 className="font-serif text-[26px] font-normal tracking-[-0.015em] text-[#18181B]">
            3. UX &amp; visual design decisions
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "One header, zero clutter",
                body: "Consolidated the earlier prototype’s stacked double header (130px, duplicate buttons) into a single 52px bar and a quiet 260px rail. Every control earns its place once.",
              },
              {
                icon: GitBranch,
                title: "Three modes, one grammar",
                body: "Split (collaborative), Focus (chat-first), and Canvas (artifact-first) preserve all three interaction hypotheses under one cohesive editorial design system—switching never resets state.",
              },
              {
                icon: CheckCircle2,
                title: "Progressive disclosure",
                body: "Progress and tool calls stay in the conversation above each reply, including web-search activity and source links when configured. Expand or collapse the activity there without leaving the chat.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-2xl border border-[#E6E4DE] bg-white p-5">
                  <Icon className="h-4 w-4 text-[#1B3B32]" strokeWidth={1.75} />
                  <h3 className="mt-3 text-[14.5px] font-semibold text-[#18181B]">{card.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525B]">{card.body}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-2xl border border-[#E6E4DE] bg-white p-5 text-[13.5px] leading-relaxed text-[#52525B]">
            <strong className="text-[#18181B]">Typography &amp; restraint:</strong> Replaced five competing fonts and
            7–10px micro-labels with a disciplined three-role pairing—<em>Inter</em> (12–15px UI and reading prose),{" "}
            <em>Newsreader</em> (editorial display headlines and website previews), and <em>JetBrains Mono</em> (protocol
            events and JSON patches)—over warm alabaster (<code className="font-mono text-[12px]">#F5F4F0</code>), crisp
            white, and a single deep-pine accent (<code className="font-mono text-[12px]">#1B3B32</code>).
          </div>
        </section>

        {/* Section 4: Try it */}
        <section className="mt-14">
          <h2 className="font-serif text-[26px] font-normal tracking-[-0.015em] text-[#18181B]">
            4. Suggested walkthrough prompts
          </h2>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {[
              ["Adapt this draft for the UK", "Shows update_workspace_brief + versioned draft update + UK framing."],
              ["Remember that our brand voice is crisp and editorial", "Applies a narrow STATE_DELTA to /brand/voice with one-click Undo."],
              ["Change our positioning to Context-first AI for global teams", "Triggers human-in-the-loop Approve / Reject before modifying core identity."],
              ["Add “revolutionary” in Edit → Check voice", "Triggers the live avoided-vocabulary guardrail and one-click Fix with SIA."],
              ["Shorten this into an X post", "Switches format to X, renders the 280-char preview, and saves a new version."],
              ["Simulate error", "Emits RUN_ERROR cleanly, preserves your message and draft, and recovers on Retry."],
            ].map(([prompt, note]) => (
              <div key={prompt} className="rounded-xl border border-[#E6E4DE] bg-white px-4 py-3">
                <p className="font-mono text-[12.5px] font-medium text-[#1B3B32]">“{prompt}”</p>
                <p className="mt-1 text-[12.5px] text-[#52525B]">{note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Honest Gap Analysis */}
        <section className="mt-14">
          <h2 className="font-serif text-[26px] font-normal tracking-[-0.015em] text-[#18181B]">
            5. Completed scope vs. production roadmap
          </h2>
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#EAE8E2] bg-[#FAF9F6] text-[12px] font-semibold text-[#52525B]">
                  <th className="px-5 py-3 sm:w-[20%]">Area</th>
                  <th className="px-5 py-3 sm:w-[44%]">Built &amp; verified</th>
                  <th className="px-5 py-3">Next for production</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE9]">
                {roadmapRows.map((r) => (
                  <tr key={r.area} className="align-top">
                    <td className="px-5 py-3.5 font-medium text-[#18181B]">{r.area}</td>
                    <td className="px-5 py-3.5 leading-relaxed text-[#3F3F46]">{r.done}</td>
                    <td className="px-5 py-3.5 leading-relaxed text-[#71717A]">{r.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="mt-12 flex justify-between border-t border-[#E6E4DE] pt-6">
          <span className="text-[12.5px] text-[#71717A]">SIA · Built for Sorsiri</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1B3B32] hover:underline"
          >
            Return to SIA workspace <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>
    </div>
  );
}

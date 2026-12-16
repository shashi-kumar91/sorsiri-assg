"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Columns2,
  Database,
  Globe,
  Layers,
  LayoutTemplate,
  Maximize2,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  SquarePen,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { FORMAT_LIST, FORMAT_META, MARKET_LIST, WORKFLOW_TEMPLATES } from "@/lib/defaults";
import type { ViewMode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ModalShell } from "./SiaMark";

export function TemplatesModal({
  open,
  onClose,
  controller,
}: {
  open: boolean;
  onClose: () => void;
  controller: WorkspaceController;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Workflow templates"
      description="Each template configures structured shared state (brand mode, format, market, and tone) before the run begins."
      maxWidthClass="max-w-3xl"
    >
      <div className="grid gap-3.5 p-6 sm:grid-cols-2">
        {WORKFLOW_TEMPLATES.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-xl border border-[#E6E4DE] bg-[#FAF9F6]/60 p-5 transition hover:border-[#C8D7D1] hover:bg-white"
          >
            <div>
              <span className="inline-block rounded-md bg-[#EEF3F1] px-2 py-0.5 text-[11px] font-medium text-[#1B3B32]">
                {tpl.category}
              </span>
              <h3 className="mt-2.5 text-[15px] font-semibold text-[#18181B]">{tpl.name}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#52525B]">{tpl.description}</p>
              <p className="mt-3 text-[11.5px] text-[#71717A]">{tpl.outcome}</p>
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-[#ECEAE4] pt-3.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void controller.applyTemplate(tpl.id, true);
                }}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1B3B32] px-3 text-[12.5px] font-medium text-white transition hover:bg-[#244D41]"
              >
                <Play className="h-3 w-3 fill-current" /> Run with SIA
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void controller.applyTemplate(tpl.id, false);
                }}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-[#DDDAD2] bg-white px-3 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE]"
              >
                Load draft
              </button>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Plus;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  controller,
  onChangeViewMode,
  onOpenBrand,
  onOpenOutputs,
  onOpenTemplates,
  onOpenSettings,
}: {
  open: boolean;
  onClose: () => void;
  controller: WorkspaceController;
  onChangeViewMode: (mode: ViewMode) => void;
  onOpenBrand: () => void;
  onOpenOutputs: (id?: string) => void;
  onOpenTemplates: () => void;
  onOpenSettings: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      { id: "new", group: "Actions", label: "New conversation", icon: Plus, run: () => void controller.newConversation() },
      { id: "brand", group: "Actions", label: "Edit brand memory", hint: controller.activeMode === "global" ? "Global OS" : "Presence OS", icon: Brain, run: onOpenBrand },
      { id: "outputs", group: "Actions", label: "Open output library", hint: `${controller.outputs.length} saved`, icon: Layers, run: () => onOpenOutputs() },
      { id: "templates", group: "Actions", label: "Browse workflow templates", icon: LayoutTemplate, run: onOpenTemplates },
      { id: "arch", group: "Actions", label: "Read architecture & UX notes", hint: "/architecture", icon: BookOpen, run: () => router.push("/architecture") },
      { id: "settings", group: "Actions", label: "Engine & workspace settings", icon: Settings2, run: onOpenSettings },
      {
        id: "mode-toggle",
        group: "Brand mode",
        label: controller.activeMode === "global" ? "Switch to Presence OS (individual)" : "Switch to Global OS (business)",
        icon: Brain,
        run: () => void controller.switchBrandMode(controller.activeMode === "global" ? "presence" : "global"),
      },
      { id: "view-split", group: "Layout", label: "Split view (chat + artifact)", icon: Columns2, run: () => onChangeViewMode("split") },
      { id: "view-focus", group: "Layout", label: "Focus view (chat-first)", icon: Maximize2, run: () => onChangeViewMode("focus") },
      { id: "view-canvas", group: "Layout", label: "Canvas view (artifact-first)", icon: SquarePen, run: () => onChangeViewMode("canvas") },
      ...FORMAT_LIST.map((f) => ({
        id: `fmt-${f}`,
        group: "Format",
        label: `Set format: ${FORMAT_META[f].label}`,
        icon: Layers,
        run: () => controller.updateWorkspace({ outputFormat: f }, true),
      })),
      ...MARKET_LIST.map((m) => ({
        id: `mkt-${m}`,
        group: "Market",
        label: `Set market: ${m}`,
        icon: Globe,
        run: () => controller.updateWorkspace({ market: m }, true),
      })),
      ...controller.conversations.slice(0, 8).map((c) => ({
        id: `conv-${c.id}`,
        group: "Conversations",
        label: c.title,
        icon: MessageSquare,
        run: () => void controller.loadConversation(c.id),
      })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((i) => `${i.label} ${i.group} ${i.hint ?? ""}`.toLowerCase().includes(q));
  }, [controller, onChangeViewMode, onOpenBrand, onOpenOutputs, onOpenSettings, onOpenTemplates, query, router]);

  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  return (
    <ModalShell open={open} onClose={onClose} title="Command palette" maxWidthClass="max-w-lg" hideHeader bodyClassName="overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-[#EAE8E2] px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-[#71717A]" />
        <input
          type="text"
          data-autofocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
            } else if (e.key === "Enter" && items[safeIndex]) {
              e.preventDefault();
              const chosen = items[safeIndex];
              onClose();
              chosen.run();
            }
          }}
          placeholder="Type a command, format, market, or conversation…"
          aria-label="Search commands"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
        />
        <kbd className="rounded border border-[#E2E0D8] bg-[#FAF9F6] px-1.5 py-0.5 font-mono text-[10.5px] text-[#71717A]">
          ESC
        </kbd>
      </div>
      <div className="max-h-[360px] overflow-y-auto p-2">
        {items.length === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-[#71717A]">No matching commands.</p>
        ) : (
          items.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === safeIndex;
            const showGroup = idx === 0 || items[idx - 1].group !== item.group;
            return (
              <div key={item.id}>
                {showGroup && (
                  <p className="px-2.5 pb-1 pt-2.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-[#71717A] first:pt-1">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onClose();
                    item.run();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition",
                    active ? "bg-[#EEF3F1] text-[#132A24]" : "text-[#27272A] hover:bg-[#F5F4F0]",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#52525B]" strokeWidth={1.65} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.hint ? (
                    <span className="shrink-0 text-[11.5px] text-[#71717A]">{item.hint}</span>
                  ) : active ? (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#1B3B32]" />
                  ) : null}
                </button>
              </div>
            );
          })
        )}
      </div>
    </ModalShell>
  );
}

export function SettingsModal({
  open,
  onClose,
  controller,
}: {
  open: boolean;
  onClose: () => void;
  controller: WorkspaceController;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const { refreshHealth } = controller;

  useEffect(() => {
    if (open) {
      void refreshHealth();
    }
  }, [open, refreshHealth]);

  const { health } = controller;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Engine & workspace"
      description="Inspect the AG-UI runtime, database persistence, and server-side model configuration."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5 p-6 text-[13px]">
        {/* Status cards */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#71717A]">AG-UI transport</span>
              <CheckCircle2 className="h-4 w-4 text-[#166534]" />
            </div>
            <p className="mt-1.5 text-[14px] font-semibold text-[#18181B]">{health.provider}</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[#52525B]">{health.model}</p>
          </div>

          <div className="rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#71717A]">PostgreSQL storage</span>
              <Database className={cn("h-4 w-4", health.dbOk ? "text-[#166534]" : "text-[#DC2626]")} />
            </div>
            <p className="mt-1.5 text-[14px] font-semibold text-[#18181B]">
              {health.dbOk ? "Connected" : "Unavailable"}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#52525B]">
              {health.counts
                ? `${health.counts.conversations} threads · ${health.counts.outputs} outputs · ${health.counts.runs} runs`
                : "Drizzle ORM"}
            </p>
          </div>
        </div>

        {/* Engine preference */}
        <div>
          <div className="flex items-center justify-between">
            <label className="font-medium text-[#18181B]">Engine selection</label>
            <button
              type="button"
              onClick={() => void refreshHealth()}
              className="inline-flex items-center gap-1 text-[12px] text-[#52525B] hover:text-[#18181B]"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(
              [
                {
                  id: "auto",
                  title: "Auto (recommended)",
                  desc: health.agentConfigured
                    ? health.engine === "gemini"
                      ? "Uses Gemini with Google Search grounding for research"
                      : `Uses ${health.provider}`
                    : "Falls back to built-in engine until a key is set",
                },
                {
                  id: "built-in",
                  title: "Built-in AG-UI engine",
                  desc: "Deterministic local tools; no model or web access",
                },
              ] as const
            ).map((opt) => {
              const active = controller.enginePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => controller.setEnginePreference(opt.id)}
                  className={cn(
                    "rounded-xl border p-3 text-left transition",
                    active ? "border-[#1B3B32] bg-[#F3F7F5]" : "border-[#E4E2DC] bg-white hover:bg-[#FAF9F6]",
                  )}
                >
                  <p className="font-medium text-[#18181B]">{opt.title}</p>
                  <p className="mt-0.5 text-[12px] text-[#71717A]">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Honest server-side key note */}
        <div className="rounded-xl border border-[#E6E4DE] bg-white p-4">
          <p className="font-medium text-[#18181B]">Connecting a live LLM or Pydantic AI backend</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#52525B]">
            API keys stay strictly server-side and are never entered in the browser. Set one of the following in your
            server environment and restart. Google Search grounding for current web research is available with Gemini:
          </p>
          <pre className="mt-2.5 overflow-x-auto rounded-lg bg-[#F5F4F0] p-3 font-mono text-[11.5px] leading-relaxed text-[#27272A]">
{`GEMINI_API_KEY=...        # or OPENAI_API_KEY / OPENROUTER_API_KEY / ANTHROPIC_API_KEY / GROQ_API_KEY
AI_MODEL=google:gemini-3.5-flash-lite

# OpenRouter example
OPENROUTER_API_KEY=...
AI_MODEL=openrouter:deepseek/deepseek-v4.1-flash
# Gemini research uses Google Search grounding (Google API quotas/billing may apply)
# Optional: proxy directly to backend/app/main.py (FastAPI + Pydantic AI)
PYDANTIC_AGUI_URL=http://127.0.0.1:8000/ag-ui`}
          </pre>
        </div>

        {/* Diagnostics & reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE8E2] pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              controller.sendMessage("Simulate error");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E0D8] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F5F4F0]"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" /> Test error & retry
          </button>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-[#991B1B]">Reset all data?</span>
              <button
                type="button"
                onClick={async () => {
                  await controller.resetWorkspace();
                  setConfirmReset(false);
                  onClose();
                }}
                className="rounded-lg bg-[#991B1B] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#7F1D1D]"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2 py-1.5 text-[12px] text-[#52525B] hover:bg-[#F3F2EE]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-[#71717A] transition hover:bg-[#FEF2F2] hover:text-[#991B1B]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset demo data
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

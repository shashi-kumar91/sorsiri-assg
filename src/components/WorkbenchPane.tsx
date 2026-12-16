"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookmarkPlus,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileText,
  Layers,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { buildSharedState } from "@/lib/ag-ui/client";
import { FORMAT_LIST, FORMAT_META, MARKET_LIST, MARKET_SHORT, TONE_LIST } from "@/lib/defaults";
import type { Market, OutputFormat, Tone } from "@/lib/types";
import {
  checkBrandVoice,
  cn,
  composeDraftPlainText,
  computeBrandCompleteness,
  downloadTextFile,
  formatArtifactMarkdown,
  formatTime,
  normalizeHashtags,
  slugify,
} from "@/lib/utils";
import { ArtifactRenderer, VoiceGuardrailBar } from "./ArtifactRenderer";

export type WorkbenchTab = "artifact" | "state";

interface WorkbenchPaneProps {
  controller: WorkspaceController;
  tab: WorkbenchTab;
  onChangeTab: (tab: WorkbenchTab) => void;
  onOpenBrand: () => void;
  onOpenOutputs: (id?: string) => void;
  onClose?: () => void;
  expanded?: boolean;
}

function UpdatedBadge() {
  return (
    <span className="rounded-full bg-[#EEF3F1] px-1.5 py-0.5 text-[10.5px] font-medium text-[#1B3B32]">
      Updated by SIA
    </span>
  );
}

export function WorkbenchPane({
  controller,
  tab,
  onChangeTab,
  onOpenBrand,
  onOpenOutputs,
  onClose,
  expanded = false,
}: WorkbenchPaneProps) {
  const { workspace, brand, selectedOutput } = controller;
  const [artifactMode, setArtifactMode] = useState<"preview" | "edit">("preview");
  const [showRawJson, setShowRawJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [hashtagInput, setHashtagInput] = useState<string | null>(null);

  const hasDraft = Boolean(workspace.draft.title.trim() || workspace.draft.body.trim());
  const voiceCheck = useMemo(
    () => checkBrandVoice(workspace.draft, brand, workspace.outputFormat),
    [workspace.draft, brand, workspace.outputFormat],
  );
  const completeness = useMemo(() => computeBrandCompleteness(brand), [brand]);
  const sharedStateJson = useMemo(
    () => JSON.stringify(buildSharedState(brand, workspace), null, 2),
    [brand, workspace],
  );

  const isDraftDirty = useMemo(() => {
    if (!selectedOutput) return hasDraft;
    return (
      selectedOutput.title !== workspace.draft.title ||
      selectedOutput.body !== workspace.draft.body ||
      selectedOutput.hashtags.join(" ") !== workspace.draft.hashtags.join(" ")
    );
  }, [selectedOutput, workspace.draft, hasDraft]);

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(composeDraftPlainText(workspace.draft, workspace.outputFormat));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      controller.notify("Copied draft to clipboard");
    } catch {
      controller.notify("Could not copy draft.", { tone: "error" });
    }
  };

  const handleExport = () => {
    const md = formatArtifactMarkdown({
      title: workspace.draft.title || "Untitled draft",
      body: workspace.draft.body,
      hashtags: workspace.draft.hashtags,
      format: workspace.outputFormat,
      market: workspace.market,
      tone: workspace.tone,
      brandName: brand.name || "Sorsiri",
      version: selectedOutput?.version ?? 1,
      status: selectedOutput?.status ?? "draft",
    });
    downloadTextFile(`${slugify(workspace.draft.title || "draft")}.md`, md, "text/markdown;charset=utf-8");
    controller.notify("Exported as Markdown");
  };

  const handleToggleApprove = async () => {
    if (!selectedOutput) {
      const created = await controller.saveDraftAsOutput(true);
      if (created) {
        await controller.updateOutput(created.id, { status: "approved" }, "Artifact approved");
      }
      return;
    }
    const next = selectedOutput.status === "approved" ? "draft" : "approved";
    await controller.updateOutput(
      selectedOutput.id,
      { status: next },
      next === "approved" ? "Marked as approved" : "Returned to draft",
    );
  };

  const quickActions = [
    workspace.market !== "United Kingdom"
      ? { label: "Adapt for UK", prompt: "Adapt this draft for the UK" }
      : { label: "Adapt for India", prompt: "Adapt this draft for India" },
    workspace.outputFormat !== "x"
      ? { label: "Turn into X post", prompt: "Shorten this into a concise X post" }
      : { label: "Expand for LinkedIn", prompt: "Turn this into a professional LinkedIn post" },
    { label: "Make it shorter", prompt: "Make this draft shorter and tighter" },
    { label: "Add CTA", prompt: "Add a CTA using our active brand offer" },
  ];

  const wsUpdated = new Set(workspace.lastUpdatedFields ?? []);
  const brandUpdated = new Set(brand.updatedBy === "sia" ? brand.lastUpdatedFields : []);

  return (
    <aside
      className={cn(
        "flex h-full min-w-0 flex-col border-l border-[#E6E4DE] bg-[#F9F8F5]",
        expanded ? "flex-1" : "w-full",
      )}
      aria-label="Shared workspace panel"
    >
      {/* 52px header matching ChatPane */}
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[#EAE8E2] bg-[#F9F8F5] px-4">
        <div className="flex items-center gap-1" role="tablist" aria-label="Workspace tabs">
          {(
            [
              { id: "artifact", label: "Artifact", icon: FileText },
              { id: "state", label: "State", icon: SlidersHorizontal },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(id)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition",
                  active
                    ? "bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-[#E4E2DC]"
                    : "text-[#52525B] hover:bg-[#EFECE6] hover:text-[#18181B]",
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpenOutputs(selectedOutput?.id)}
            title="Open output library"
            aria-label="Open output library"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-[#52525B] transition hover:bg-[#EFECE6] hover:text-[#18181B]"
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.65} />
            <span className="hidden sm:inline">Library</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close workspace panel"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#EFECE6] hover:text-[#18181B]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tab Body */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "artifact" && (
          <div className={cn("mx-auto space-y-4 p-4 sm:p-5", expanded ? "max-w-[680px] py-8" : "max-w-none")}>
            {/* Artifact toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="rounded-md border border-[#E4E2DC] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#3F3F46]">
                  v{selectedOutput?.version ?? 1}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    selectedOutput?.status === "approved"
                      ? "bg-[#ECFDF3] text-[#166534] ring-1 ring-[#BBF7D0]"
                      : "bg-[#EFECE6] text-[#52525B]",
                  )}
                >
                  {selectedOutput?.status === "approved" ? "Approved" : "Draft"}
                </span>
                <span className="text-[#71717A]">
                  {MARKET_SHORT[workspace.market]} · {workspace.tone}
                </span>
                {workspace.draftUpdatedBy === "user" && isDraftDirty && (
                  <span className="text-[11px] text-[#92400E]">· Edited</span>
                )}
              </div>

              <div className="inline-flex rounded-lg border border-[#E4E2DC] bg-[#EFECE6] p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setArtifactMode("preview")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition",
                    artifactMode === "preview" ? "bg-white text-[#18181B] shadow-2xs" : "text-[#52525B]",
                  )}
                >
                  <Eye className="h-3 w-3" /> Preview
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHashtagInput(workspace.draft.hashtags.join(" "));
                    setArtifactMode("edit");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition",
                    artifactMode === "edit" ? "bg-white text-[#18181B] shadow-2xs" : "text-[#52525B]",
                  )}
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
              </div>
            </div>

            {artifactMode === "preview" ? (
              <ArtifactRenderer
                draft={workspace.draft}
                format={workspace.outputFormat}
                market={workspace.market}
                tone={workspace.tone}
                brandName={brand.name}
                brandRole={brand.role}
                isGenerating={workspace.status === "generating"}
              />
            ) : (
              <div className="space-y-3.5 rounded-2xl border border-[#E6E4DE] bg-white p-5 shadow-[0_1px_3px_rgba(24,24,27,0.04)]">
                <div>
                  <label htmlFor="draft-title" className="block text-[12px] font-medium text-[#52525B]">
                    Headline / hook
                  </label>
                  <input
                    id="draft-title"
                    type="text"
                    value={workspace.draft.title}
                    onChange={(e) => controller.updateDraft({ title: e.target.value })}
                    placeholder="Enter a clear opening headline…"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-2 text-[14px] font-medium text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="draft-body" className="block text-[12px] font-medium text-[#52525B]">
                    Body copy
                  </label>
                  <textarea
                    id="draft-body"
                    rows={expanded ? 12 : 9}
                    value={workspace.draft.body}
                    onChange={(e) => controller.updateDraft({ body: e.target.value })}
                    placeholder="Write or refine your copy directly. SIA reads these edits on the next turn…"
                    className="mt-1.5 w-full resize-y rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-2.5 text-[13.5px] leading-[1.65] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="draft-tags" className="block text-[12px] font-medium text-[#52525B]">
                    Hashtags
                  </label>
                  <input
                    id="draft-tags"
                    type="text"
                    value={hashtagInput ?? workspace.draft.hashtags.join(" ")}
                    onChange={(e) => {
                      setHashtagInput(e.target.value);
                      controller.updateDraft({ hashtags: normalizeHashtags(e.target.value) });
                    }}
                    onBlur={() => setHashtagInput(null)}
                    placeholder="#BrandStrategy #GlobalFirst"
                    className="mt-1.5 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-2 text-[13px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EEE9] pt-3">
                  <span className="text-[11.5px] text-[#71717A]">
                    Edits sync automatically to shared state.
                  </span>
                  {selectedOutput && isDraftDirty && (
                    <button
                      type="button"
                      onClick={() => void controller.saveDraftAsOutput(false)}
                      className="rounded-lg bg-[#1B3B32] px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#244D41]"
                    >
                      Save to v{selectedOutput.version}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Action bar */}
            {hasDraft && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleApprove()}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition",
                    selectedOutput?.status === "approved"
                      ? "border border-[#BBF7D0] bg-[#ECFDF3] text-[#166534] hover:bg-[#DCFCE7]"
                      : "bg-[#1B3B32] text-white hover:bg-[#244D41]",
                  )}
                >
                  <Check className="h-3.5 w-3.5" />
                  {selectedOutput?.status === "approved" ? "Approved" : "Approve"}
                </button>
                <button
                  type="button"
                  onClick={() => void controller.saveDraftAsOutput(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save version
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyDraft()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#166534]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  aria-label="Export Markdown"
                  title="Export as Markdown"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#3F3F46] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Brand voice guardrail */}
            <VoiceGuardrailBar
              check={voiceCheck}
              brand={brand}
              disabled={controller.isRunning}
              onFixVoice={() =>
                controller.sendMessage(
                  voiceCheck.overLimit
                    ? "Shorten this draft so it fits cleanly within the character limit and remove any avoided words."
                    : "Remove avoided words and align this draft with our brand voice.",
                )
              }
            />

            {/* Quick refinements */}
            {hasDraft && (
              <div className="pt-1">
                <p className="mb-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#71717A]">
                  <Sparkles className="h-3 w-3 text-[#1B3B32]" />
                  Refine with SIA
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickActions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      disabled={controller.isRunning}
                      onClick={() => controller.sendMessage(act.prompt)}
                      className="rounded-lg border border-[#E4E2DC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#3F3F46] transition hover:border-[#C8D7D1] hover:bg-[#F5F9F7] hover:text-[#1B3B32] disabled:opacity-50"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "state" && (
          <div className={cn("mx-auto space-y-4 p-4 sm:p-5", expanded ? "max-w-[680px] py-8" : "max-w-none")}>
            {/* Workspace brief */}
            <section className="rounded-2xl border border-[#E6E4DE] bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-semibold text-[#18181B]">Workspace brief</h3>
                <span className="font-mono text-[11px] text-[#71717A]">/workspace</span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#71717A]">
                Two-way shared state sent on every AG-UI run.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="ws-topic" className="text-[12px] font-medium text-[#52525B]">
                      Topic
                    </label>
                    {wsUpdated.has("topic") && <UpdatedBadge />}
                  </div>
                  <input
                    id="ws-topic"
                    type="text"
                    value={workspace.topic}
                    onChange={(e) => controller.updateWorkspace({ topic: e.target.value })}
                    placeholder="What should SIA write about?"
                    className="mt-1 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-1.5 text-[13px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="ws-audience" className="text-[12px] font-medium text-[#52525B]">
                      Audience
                    </label>
                    {wsUpdated.has("audience") && <UpdatedBadge />}
                  </div>
                  <input
                    id="ws-audience"
                    type="text"
                    value={workspace.audience}
                    onChange={(e) => controller.updateWorkspace({ audience: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-1.5 text-[13px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="ws-format" className="block text-[12px] font-medium text-[#52525B]">
                      Format
                    </label>
                    <select
                      id="ws-format"
                      value={workspace.outputFormat}
                      onChange={(e) => controller.updateWorkspace({ outputFormat: e.target.value as OutputFormat }, true)}
                      className="mt-1 h-8 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-2 text-[12.5px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                    >
                      {FORMAT_LIST.map((f) => (
                        <option key={f} value={f}>
                          {FORMAT_META[f].shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ws-market" className="block text-[12px] font-medium text-[#52525B]">
                      Market
                    </label>
                    <select
                      id="ws-market"
                      value={workspace.market}
                      onChange={(e) => controller.updateWorkspace({ market: e.target.value as Market }, true)}
                      className="mt-1 h-8 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-2 text-[12.5px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                    >
                      {MARKET_LIST.map((m) => (
                        <option key={m} value={m}>
                          {MARKET_SHORT[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ws-tone" className="block text-[12px] font-medium text-[#52525B]">
                      Tone
                    </label>
                    <select
                      id="ws-tone"
                      value={workspace.tone}
                      onChange={(e) => controller.updateWorkspace({ tone: e.target.value as Tone }, true)}
                      className="mt-1 h-8 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-2 text-[12.5px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
                    >
                      {TONE_LIST.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            {/* Active Brand Memory snapshot */}
            <section className="rounded-2xl border border-[#E6E4DE] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[#18181B]">
                    {brand.name || "Brand memory"}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[#71717A]">
                    {brand.mode === "presence" ? "Presence OS" : "Global OS"} · {completeness.percent}% complete ·{" "}
                    {brand.updatedBy === "sia" ? "Updated by SIA" : "Edited by you"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenBrand}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E2E0D8] px-2.5 py-1 text-[12px] font-medium text-[#1B3B32] transition hover:bg-[#EEF3F1]"
                >
                  Edit all <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                <div
                  className="h-full rounded-full bg-[#1B3B32] transition-all duration-300"
                  style={{ width: `${completeness.percent}%` }}
                />
              </div>

              <dl className="mt-4 space-y-3 text-[12.5px]">
                <div>
                  <dt className="flex items-center justify-between text-[11.5px] font-medium text-[#71717A]">
                    <span>Positioning</span>
                    {brandUpdated.has("positioning") && <UpdatedBadge />}
                  </dt>
                  <dd className="mt-0.5 leading-relaxed text-[#27272A]">{brand.positioning || "—"}</dd>
                </div>
                <div>
                  <dt className="flex items-center justify-between text-[11.5px] font-medium text-[#71717A]">
                    <span>Voice</span>
                    {brandUpdated.has("voice") && <UpdatedBadge />}
                  </dt>
                  <dd className="mt-0.5 leading-relaxed text-[#27272A]">{brand.voice || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] font-medium text-[#71717A]">Preferred vocabulary</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1">
                    {brand.wordsUse.map((w) => (
                      <span
                        key={w}
                        className="rounded-md bg-[#EEF3F1] px-2 py-0.5 text-[11.5px] font-medium text-[#1B3B32]"
                      >
                        {w}
                      </span>
                    ))}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] font-medium text-[#71717A]">Avoided terms</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1">
                    {brand.wordsAvoid.map((w) => (
                      <span
                        key={w}
                        className="rounded-md bg-[#FEF2F2] px-2 py-0.5 text-[11.5px] text-[#991B1B]"
                      >
                        {w}
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Live SharedState JSON */}
            <section className="overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white">
              <div className="flex items-center justify-between px-4 py-3">
                <button
                  type="button"
                  onClick={() => setShowRawJson((v) => !v)}
                  className="inline-flex items-center gap-2 text-[13px] font-medium text-[#18181B]"
                >
                  <Braces className="h-3.5 w-3.5 text-[#52525B]" />
                  Live SharedState JSON
                  {showRawJson ? (
                    <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-[#71717A]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(sharedStateJson);
                    setCopiedJson(true);
                    window.setTimeout(() => setCopiedJson(false), 1400);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-[#52525B] hover:bg-[#F3F2EE]"
                >
                  {copiedJson ? <Check className="h-3 w-3 text-[#166534]" /> : <Copy className="h-3 w-3" />}
                  {copiedJson ? "Copied" : "Copy"}
                </button>
              </div>
              {showRawJson && (
                <pre className="max-h-72 overflow-auto border-t border-[#F0EEE9] bg-[#FAF9F6] p-3.5 font-mono text-[11px] leading-relaxed text-[#27272A]">
                  {sharedStateJson}
                </pre>
              )}
            </section>
          </div>
        )}

      </div>
    </aside>
  );
}

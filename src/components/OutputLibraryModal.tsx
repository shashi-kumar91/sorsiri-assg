"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  CopyPlus,
  Download,
  GitCompareArrows,
  Pencil,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { FORMAT_LIST, FORMAT_META, MARKET_SHORT } from "@/lib/defaults";
import type { OutputFormat, OutputStatus } from "@/lib/types";
import {
  cn,
  composeDraftPlainText,
  diffLines,
  downloadTextFile,
  formatArtifactMarkdown,
  formatRelativeDate,
  slugify,
} from "@/lib/utils";
import { ArtifactRenderer } from "./ArtifactRenderer";
import { FormatIcon, ModalShell } from "./SiaMark";

export function OutputLibraryModal({
  open,
  onClose,
  controller,
  initialOutputId,
  onOpenedInWorkspace,
}: {
  open: boolean;
  onClose: () => void;
  controller: WorkspaceController;
  initialOutputId?: string;
  onOpenedInWorkspace: () => void;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "thread">("all");
  const [formatFilter, setFormatFilter] = useState<"all" | OutputFormat>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | OutputStatus>("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialOutputId ?? controller.selectedOutput?.id ?? controller.outputs[0]?.id ?? null,
  );
  const [compareId, setCompareId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return controller.outputs.filter((item) => {
      if (scope === "thread" && item.conversationId !== controller.activeConversationId) return false;
      if (formatFilter !== "all" && item.format !== formatFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (favoritesOnly && !item.favorite) return false;
      if (q) {
        const hay = `${item.title} ${item.body} ${item.market} ${item.brandName} ${item.hashtags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [controller.outputs, controller.activeConversationId, scope, formatFilter, statusFilter, favoritesOnly, query]);

  const selected = filtered.find((o) => o.id === selectedId) ?? filtered[0] ?? null;
  const compareTarget = compareId ? controller.outputs.find((o) => o.id === compareId) ?? null : null;
  const otherOutputs = selected ? controller.outputs.filter((o) => o.id !== selected.id) : [];

  const diff = useMemo(() => {
    if (!selected || !compareTarget) return null;
    const before = `${compareTarget.title}\n\n${compareTarget.body}`;
    const after = `${selected.title}\n\n${selected.body}`;
    return diffLines(before, after);
  }, [selected, compareTarget]);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Output library"
      description="Versioned, persistent artifacts across LinkedIn, X, website sections, and hiring notes."
      maxWidthClass="max-w-5xl"
      bodyClassName="flex flex-col overflow-hidden"
      headerExtra={
        controller.outputs.length > 0 ? (
          <button
            type="button"
            onClick={() => void controller.clearOutputs()}
            className="hidden rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-[#71717A] transition hover:bg-[#FEF2F2] hover:text-[#991B1B] sm:inline-flex"
          >
            Clear all
          </button>
        ) : undefined
      }
    >
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE8E2] bg-[#FAF9F6] px-5 py-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="search"
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search artifacts…"
            aria-label="Search output library"
            className="h-8 w-full rounded-lg border border-[#E2E0D8] bg-white pl-8 pr-3 text-[12.5px] text-[#18181B] focus:border-[#1B3B32]/45 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter scope"
          value={scope}
          onChange={(e) => setScope(e.target.value as "all" | "thread")}
          className="h-8 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-[12px] text-[#3F3F46]"
        >
          <option value="all">All threads</option>
          <option value="thread">This thread</option>
        </select>

        <select
          aria-label="Filter format"
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value as "all" | OutputFormat)}
          className="h-8 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-[12px] text-[#3F3F46]"
        >
          <option value="all">All formats</option>
          {FORMAT_LIST.map((f) => (
            <option key={f} value={f}>
              {FORMAT_META[f].shortLabel}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | OutputStatus)}
          className="h-8 rounded-lg border border-[#E2E0D8] bg-white px-2.5 text-[12px] text-[#3F3F46]"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="approved">Approved</option>
        </select>

        <button
          type="button"
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly((v) => !v)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition",
            favoritesOnly
              ? "border-[#F3D89A] bg-[#FFFBEB] text-[#92400E]"
              : "border-[#E2E0D8] bg-white text-[#52525B] hover:text-[#18181B]",
          )}
        >
          <Star className={cn("h-3.5 w-3.5", favoritesOnly && "fill-current")} />
          Starred
        </button>
      </div>

      {/* Split view */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[310px_1fr]">
        <div className="max-h-[240px] divide-y divide-[#F0EEE9] overflow-y-auto border-b border-[#EAE8E2] bg-white md:max-h-none md:border-b-0 md:border-r">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-[#71717A]">No artifacts match these filters.</p>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setCompareId(null);
                    setRenaming(false);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-1 px-4 py-3.5 text-left transition",
                    active ? "bg-[#F3F6F4]" : "hover:bg-[#FAF9F6]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#52525B]">
                      <FormatIcon format={item.format} className="h-3 w-3 text-[#1B3B32]" />
                      {FORMAT_META[item.format].shortLabel} · {MARKET_SHORT[item.market]}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {item.favorite && <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />}
                      <span className="font-mono text-[10.5px] text-[#71717A]">v{item.version}</span>
                    </span>
                  </div>
                  <p className="line-clamp-1 text-[13.5px] font-medium text-[#18181B]">{item.title}</p>
                  <div className="flex items-center justify-between text-[11.5px] text-[#71717A]">
                    <span className={item.status === "approved" ? "font-medium text-[#166534]" : ""}>
                      {item.status === "approved" ? "Approved" : "Draft"}
                    </span>
                    <span>{formatRelativeDate(item.updatedAt)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="min-h-0 overflow-y-auto bg-[#F9F8F5] px-5 pb-8 pt-5 sm:px-6">
          {!selected ? (
            <div className="flex h-full min-h-[260px] items-center justify-center text-[13.5px] text-[#71717A]">
              Select an artifact to preview, compare, or export.
            </div>
          ) : (
            <div className="mx-auto max-w-[600px] space-y-4">
              {/* Selected header & actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renaming ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={renameDraft}
                      autoFocus
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && renameDraft.trim()) {
                          void controller.updateOutput(selected.id, { title: renameDraft.trim() }, "Renamed artifact");
                          setRenaming(false);
                        } else if (e.key === "Escape") {
                          setRenaming(false);
                        }
                      }}
                      className="h-8 flex-1 rounded-lg border border-[#1B3B32]/45 bg-white px-2.5 text-[13.5px] font-medium outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (renameDraft.trim()) {
                          void controller.updateOutput(selected.id, { title: renameDraft.trim() }, "Renamed artifact");
                        }
                        setRenaming(false);
                      }}
                      className="h-8 rounded-lg bg-[#1B3B32] px-2.5 text-[12px] font-medium text-white"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="rounded-md border border-[#E2E0D8] bg-white px-2 py-0.5 font-mono text-[11px] text-[#3F3F46]">
                      v{selected.version}
                    </span>
                    <span className="truncate text-[13px] font-medium text-[#52525B]">
                      {selected.brandName} · {selected.tone}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      controller.openOutputInWorkspace(selected);
                      onOpenedInWorkspace();
                      onClose();
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#1B3B32] px-3 text-[12px] font-medium text-white transition hover:bg-[#244D41]"
                  >
                    Open in workspace <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void controller.updateOutput(
                        selected.id,
                        { status: selected.status === "approved" ? "draft" : "approved" },
                        selected.status === "approved" ? "Returned to draft" : "Artifact approved",
                      )
                    }
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-medium transition",
                      selected.status === "approved"
                        ? "border-[#BBF7D0] bg-[#ECFDF3] text-[#166534]"
                        : "border-[#E2E0D8] bg-white text-[#3F3F46] hover:bg-[#F3F2EE]",
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {selected.status === "approved" ? "Approved" : "Approve"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void controller.updateOutput(selected.id, { favorite: !selected.favorite })}
                    aria-label={selected.favorite ? "Unstar artifact" : "Star artifact"}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:bg-[#F3F2EE]"
                  >
                    <Star className={cn("h-3.5 w-3.5", selected.favorite && "fill-[#D97706] text-[#D97706]")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenameDraft(selected.title);
                      setRenaming(true);
                    }}
                    aria-label="Rename artifact"
                    title="Rename"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:bg-[#F3F2EE]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const dup = await controller.duplicateOutput(selected.id);
                      if (dup) setSelectedId(dup.id);
                    }}
                    aria-label="Duplicate as new version"
                    title="Duplicate as new version"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:bg-[#F3F2EE]"
                  >
                    <CopyPlus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(composeDraftPlainText(selected, selected.format));
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1400);
                    }}
                    aria-label="Copy artifact"
                    title="Copy text"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:bg-[#F3F2EE]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#166534]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${slugify(selected.title)}-v${selected.version}.md`,
                        formatArtifactMarkdown(selected),
                        "text/markdown;charset=utf-8",
                      )
                    }
                    aria-label="Export artifact as Markdown"
                    title="Export Markdown"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:bg-[#F3F2EE]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void controller.deleteOutput(selected.id)}
                    aria-label="Delete artifact"
                    title="Delete"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#52525B] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Version compare bar */}
              {otherOutputs.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E4DE] bg-white px-3.5 py-2 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#52525B]">
                    <GitCompareArrows className="h-3.5 w-3.5 text-[#1B3B32]" />
                    Compare against
                  </span>
                  <select
                    aria-label="Compare version"
                    value={compareId ?? ""}
                    onChange={(e) => setCompareId(e.target.value || null)}
                    className="h-7 max-w-[280px] truncate rounded-md border border-[#E2E0D8] bg-[#FAF9F6] px-2 text-[12px] text-[#18181B]"
                  >
                    <option value="">None (show preview)</option>
                    {otherOutputs.map((o) => (
                      <option key={o.id} value={o.id}>
                        v{o.version} · {o.title.slice(0, 38)}
                        {o.id === selected.parentOutputId ? " (parent)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {diff && compareTarget ? (
                <div className="overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white">
                  <div className="flex items-center justify-between border-b border-[#EAE8E2] bg-[#FAF9F6] px-4 py-2.5 text-[12px] text-[#52525B]">
                    <span>
                      Showing changes from <strong className="text-[#18181B]">v{compareTarget.version}</strong> →{" "}
                      <strong className="text-[#18181B]">v{selected.version}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCompareId(null)}
                      className="font-medium text-[#1B3B32] hover:underline"
                    >
                      Exit diff
                    </button>
                  </div>
                  <div className="divide-y divide-[#F5F4F0] p-4 font-sans text-[13.5px] leading-relaxed">
                    {diff.map((line, idx) => (
                      <div
                        key={idx}
                        className={cn(
                          "rounded px-2.5 py-1",
                          line.type === "add" && "bg-[#ECFDF3] text-[#14532D]",
                          line.type === "remove" && "bg-[#FEF2F2] text-[#7F1D1D] line-through decoration-[#FCA5A5]",
                          line.type === "same" && "text-[#3F3F46]",
                        )}
                      >
                        <span className="mr-2 inline-block w-3 font-mono text-[11px] opacity-60">
                          {line.type === "add" ? "+" : line.type === "remove" ? "−" : " "}
                        </span>
                        {line.text || "\u00A0"}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <ArtifactRenderer
                  draft={{ title: selected.title, body: selected.body, hashtags: selected.hashtags }}
                  format={selected.format}
                  market={selected.market}
                  tone={selected.tone}
                  brandName={selected.brandName}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns2,
  Copy,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  PanelLeftOpen,
  PanelRight,
  Paperclip,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Square,
  SquarePen,
  ThumbsDown,
  ThumbsUp,
  Undo2,
  X,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { MAX_ATTACHMENTS, MAX_FILE_BYTES, MAX_TOTAL_BYTES } from "@/lib/ag-ui/client";
import { FORMAT_LIST, FORMAT_META, MARKET_LIST, MARKET_SHORT, TONE_LIST, WORKFLOW_TEMPLATES } from "@/lib/defaults";
import type {
  AgentRun,
  MemoryChangeRecord,
  Message,
  OutputArtifact,
  OutputFormat,
  Market,
  ToolCall,
  ToolStatus,
  Tone,
  ViewMode,
} from "@/lib/types";
import { cn, formatBytes, formatTime } from "@/lib/utils";
import { MarkdownContent } from "./MarkdownContent";
import { FormatIcon, SiaMark } from "./SiaMark";

interface ChatPaneProps {
  controller: WorkspaceController;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  sidebarOpen: boolean;
  onOpenSidebar: () => void;
  onOpenWorkbench: (tab?: "artifact" | "state") => void;
  onOpenSettings: () => void;
  compact?: boolean;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function RunActivityIcon({ status }: { status: AgentRun["steps"][number]["status"] }) {
  if (status === "running") {
    return <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#1B3B32]" />;
  }
  if (status === "error") {
    return <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />;
  }
  if (status === "complete") {
    return <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />;
  }
  return <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-[#A1A1AA]" aria-hidden="true" />;
}

function runActivityStatus(status: AgentRun["steps"][number]["status"]) {
  switch (status) {
    case "running":
      return "In progress";
    case "complete":
      return "Done";
    case "error":
      return "Failed";
    default:
      return "Queued";
  }
}

type InlineActivityItem =
  | { key: string; type: "step"; label: string; status: ToolStatus; detail: string }
  | { key: string; type: "tool"; tool: ToolCall }
  | { key: string; type: "error"; label: string; detail: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function getWebSources(value: unknown): Array<{ title: string; url: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.title !== "string" || typeof item.url !== "string") return [];
    try {
      const url = new URL(item.url);
      if (url.protocol !== "https:" && url.protocol !== "http:") return [];
      return [{ title: item.title, url: url.href }];
    } catch {
      return [];
    }
  });
}

function isPdfFile(mimeType: string, name: string) {
  return mimeType.toLowerCase().includes("pdf") || name.toLowerCase().endsWith(".pdf");
}

function buildInlineActivity(run: AgentRun): InlineActivityItem[] {
  const items = run.events.flatMap((event): InlineActivityItem[] => {
    if (event.type === "STEP_STARTED") {
      const label = typeof event.payload?.stepName === "string" ? event.payload.stepName : event.summary;
      const step = [...run.steps].reverse().find((item) => item.label === label);
      return [
        {
          key: event.id,
          type: "step",
          label,
          status: step?.status ?? "running",
          detail: step?.detail ?? "In progress",
        },
      ];
    }
    if (event.type === "TOOL_CALL_START") {
      const id = typeof event.payload?.toolCallId === "string" ? event.payload.toolCallId : "";
      const tool = run.toolCalls.find((item) => item.id === id);
      return tool ? [{ key: event.id, type: "tool", tool }] : [];
    }
    if (event.type === "RUN_ERROR") {
      const detail = typeof event.payload?.message === "string" ? event.payload.message : event.summary;
      return [{ key: event.id, type: "error", label: "Run failed", detail }];
    }
    return [];
  });
  const seenSteps = new Set(items.filter((item) => item.type === "step").map((item) => item.label));
  const seenTools = new Set(items.filter((item) => item.type === "tool").map((item) => item.tool.id));

  for (const step of run.steps) {
    if (!seenSteps.has(step.label)) {
      items.push({
        key: step.id,
        type: "step",
        label: step.label,
        status: step.status,
        detail: step.detail,
      });
    }
  }
  for (const tool of run.toolCalls) {
    if (!seenTools.has(tool.id)) items.push({ key: tool.id, type: "tool", tool });
  }
  return items;
}

function InlineRunStrip({
  run,
  isStreaming,
}: {
  run: AgentRun;
  isStreaming: boolean;
}) {
  const [expanded, setExpanded] = useState(isStreaming);
  const toolCount = run.toolCalls.length;
  const hasActivity = run.steps.length > 0 || toolCount > 0;
  const activityItems = buildInlineActivity(run);
  if (!hasActivity && !isStreaming && run.status !== "error" && run.status !== "stopped") return null;

  const durationLabel =
    run.durationMs !== null
      ? run.durationMs >= 1000
        ? `${(run.durationMs / 1000).toFixed(1)}s`
        : `${run.durationMs}ms`
      : null;

  const summary = isStreaming
    ? run.steps.find((s) => s.status === "running")?.label ||
      run.toolCalls.find((tool) => tool.status === "running")?.label ||
      "Working…"
    : run.status === "error"
      ? "Run failed"
      : run.status === "stopped"
        ? "Stopped"
        : toolCount > 0
          ? `Used ${toolCount} ${toolCount === 1 ? "tool" : "tools"}${durationLabel ? ` · ${durationLabel}` : ""}`
          : `Run complete${durationLabel ? ` · ${durationLabel}` : ""}`;

  return (
    <div className="mb-2.5">
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 text-[12px] font-medium text-[#52525B] transition hover:border-[#E6E4DE] hover:bg-[#F7F6F2] hover:text-[#18181B]"
        >
          {isStreaming ? (
            <Loader2 className="h-3 w-3 animate-spin text-[#1B3B32]" />
          ) : run.status === "error" ? (
            <AlertCircle className="h-3 w-3 text-[#B91C1C]" />
          ) : run.status === "stopped" ? (
            <Square className="h-3 w-3 text-[#71717A]" />
          ) : (
            <CheckCircle2 className="h-3 w-3 text-[#1B3B32]/75" />
          )}
          <span>{summary}</span>
          {expanded ? <ChevronDown className="h-3 w-3 text-[#71717A]" /> : <ChevronRight className="h-3 w-3 text-[#71717A]" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] text-[12px]">
          <div className="flex items-center justify-between border-b border-[#E6E4DE] px-3 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#52525B]">Run activity</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                isStreaming ? "bg-[#EEF3F1] text-[#1B3B32]" : "bg-white text-[#52525B] ring-1 ring-[#E6E4DE]",
              )}
            >
              {isStreaming ? "Live" : run.status === "error" ? "Failed" : run.status === "stopped" ? "Stopped" : "Complete"}
            </span>
          </div>
          <div
            aria-live={isStreaming ? "polite" : undefined}
            aria-label="Run activity"
            className="max-h-56 space-y-3 overflow-y-auto p-3"
          >
            {activityItems.length > 0 && (
              <div className="relative space-y-3">
                {activityItems.map((item, index) => {
                  const status = item.type === "step" ? item.status : item.type === "tool" ? item.tool.status : "error";
                  const label = item.type === "tool" ? item.tool.label : item.label;
                  return (
                    <div key={item.key} className="relative flex items-start gap-2.5">
                      {index < activityItems.length - 1 && (
                        <span className="absolute bottom-[-13px] left-[6px] top-4 w-px bg-[#E4E2DC]" aria-hidden="true" />
                      )}
                      <RunActivityIcon status={status} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-[#18181B]">{label}</p>
                          {item.type !== "error" && (
                            <span className="shrink-0 text-[10.5px] text-[#71717A]">{runActivityStatus(status)}</span>
                          )}
                        </div>
                        {item.type === "step" && item.detail !== "In progress" && item.detail !== "Completed" && (
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#71717A]">{item.detail}</p>
                        )}
                        {item.type === "tool" && (
                          <>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-[#71717A]">
                              {item.tool.name === "google_search"
                                ? `Searching: ${typeof item.tool.input.query === "string" ? item.tool.input.query : "current web sources"}`
                                : item.tool.name === "openrouter_web_search"
                                  ? `Searching the web for: ${typeof item.tool.input.query === "string" ? item.tool.input.query : "current web sources"}`
                                  : item.tool.description}
                            </p>
                            {item.tool.output?.error && (
                              <p className="mt-1 text-[11px] leading-relaxed text-[#B91C1C]">
                                {String(item.tool.output.error)}
                              </p>
                            )}
                            {getStringList(item.tool.output?.queries).length > 0 && (
                              <p className="mt-1 text-[10.5px] leading-relaxed text-[#71717A]">
                                Queries: {getStringList(item.tool.output?.queries).join(" · ")}
                              </p>
                            )}
                            {getWebSources(item.tool.output?.sources).length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                                {getWebSources(item.tool.output?.sources)
                                  .slice(0, 4)
                                  .map((source) => (
                                    <a
                                      key={`${item.tool.id}-${source.url}`}
                                      href={source.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="max-w-full truncate text-[10.5px] text-[#1B3B32] underline decoration-[#1B3B32]/30 underline-offset-2 hover:decoration-[#1B3B32]"
                                    >
                                      {source.title}
                                    </a>
                                  ))}
                              </div>
                            )}
                            {typeof item.tool.output?.note === "string" && (
                              <p className="mt-1 text-[10.5px] leading-relaxed text-[#71717A]">
                                {item.tool.output.note}
                              </p>
                            )}
                          </>
                        )}
                        {item.type === "error" && (
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#B91C1C]">{item.detail}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {!hasActivity && (
              <p className="text-[11.5px] text-[#71717A]">
                {isStreaming
                  ? "Waiting for activity…"
                  : run.status === "error"
                    ? "The run failed before any activity was recorded."
                    : "The run stopped before any activity was recorded."}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function formatMemVal(val: string | string[]): string {
  if (Array.isArray(val)) return val.length ? val.join(", ") : "(empty)";
  return val.trim() || "(empty)";
}

function MemoryChangeCard({
  proposal,
  onAction,
}: {
  proposal: MemoryChangeRecord;
  onAction: (action: "approve" | "reject" | "revert") => void;
}) {
  const isPending = proposal.status === "pending";
  return (
    <div
      className={cn(
        "mt-3.5 rounded-xl border p-4 text-[13px]",
        isPending
          ? "border-[#F3D89A] bg-[#FFFDF7]"
          : "border-[#E4E2DC] bg-[#FAF9F6]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={cn("h-4 w-4 shrink-0", isPending ? "text-[#B45309]" : "text-[#1B3B32]")}
            strokeWidth={1.75}
          />
          <span className="font-medium text-[#18181B]">
            Brand memory · {proposal.label}
          </span>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium",
            proposal.status === "pending" && "bg-[#FEF3C7] text-[#92400E]",
            proposal.status === "applied" && "bg-[#ECFDF3] text-[#166534]",
            proposal.status === "rejected" && "bg-[#F4F4F5] text-[#52525B]",
            proposal.status === "reverted" && "bg-[#F4F4F5] text-[#52525B]",
          )}
        >
          {proposal.status === "pending"
            ? "Awaiting approval"
            : proposal.status === "applied"
              ? "Applied to memory"
              : proposal.status === "rejected"
                ? "Rejected"
                : "Reverted"}
        </span>
      </div>

      <div className="mt-3 grid gap-2 rounded-lg border border-[#EAE8E2] bg-white p-3 text-[12.5px]">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-wide text-[#71717A]">Previous</span>
          <p className="mt-0.5 text-[#71717A] line-through decoration-[#D4D4D8]">
            {formatMemVal(proposal.previousValue)}
          </p>
        </div>
        <div className="border-t border-[#F0EEE9] pt-2">
          <span className="text-[11px] font-medium uppercase tracking-wide text-[#1B3B32]">
            {isPending ? "Proposed" : "Updated"}
          </span>
          <p className="mt-0.5 font-medium text-[#18181B]">{formatMemVal(proposal.nextValue)}</p>
        </div>
      </div>

      {isPending && (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onAction("approve")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B32] px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-[#244D41]"
          >
            <Check className="h-3.5 w-3.5" /> Approve & apply
          </button>
          <button
            type="button"
            onClick={() => onAction("reject")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDDAD2] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE]"
          >
            Reject
          </button>
        </div>
      )}

      {proposal.status === "applied" && (
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={() => onAction("revert")}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#52525B] transition hover:text-[#18181B]"
          >
            <Undo2 className="h-3 w-3" /> Undo change
          </button>
        </div>
      )}
    </div>
  );
}

function InlineArtifactCard({
  artifact,
  isSelected,
  onOpen,
}: {
  artifact: OutputArtifact;
  isSelected: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group mt-3.5 flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition",
        isSelected
          ? "border-[#C8D7D1] bg-[#F5F9F7] hover:border-[#1B3B32]/40"
          : "border-[#E6E4DE] bg-[#FAF9F6] hover:border-[#CFCBC0] hover:bg-white",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E0D8] bg-white text-[#1B3B32]">
          <FormatIcon format={artifact.format} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-medium text-[#18181B]">{artifact.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#71717A]">
            <span>{FORMAT_META[artifact.format].shortLabel}</span>
            <span>·</span>
            <span>{MARKET_SHORT[artifact.market]}</span>
            <span>·</span>
            <span className="font-mono text-[11px]">v{artifact.version}</span>
            <span>·</span>
            <span className={artifact.status === "approved" ? "font-medium text-[#166534]" : ""}>
              {artifact.status === "approved" ? "Approved" : "Draft"}
            </span>
          </p>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[#1B3B32] transition group-hover:translate-x-0.5">
        <span className="hidden sm:inline">Open</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

export function ChatPane({
  controller,
  viewMode,
  onChangeViewMode,
  sidebarOpen,
  onOpenSidebar,
  onOpenWorkbench,
  onOpenSettings,
  compact = false,
}: ChatPaneProps) {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [filePreviewUrls, setFilePreviewUrls] = useState<Map<File, string>>(new Map());
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(controller.activeTitle);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const filePreviewUrlsRef = useRef(new Map<File, string>());
  const stickToBottomRef = useRef(true);

  useEffect(
    () => () => {
      recognitionRef.current?.stop();
      for (const previewUrl of filePreviewUrlsRef.current.values()) {
        URL.revokeObjectURL(previewUrl);
      }
      filePreviewUrlsRef.current.clear();
    },
    [],
  );


  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 44), 180)}px`;
  }, [input]);

  // Smooth auto-scroll while pinned to bottom (keep short initial threads framed cleanly from the top)
  const lastMsgContent = controller.messages[controller.messages.length - 1]?.content ?? "";
  const didMountScrollRef = useRef(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    if (!didMountScrollRef.current) {
      didMountScrollRef.current = true;
      if (controller.messages.length <= 2) return;
      el.scrollTo({ top: el.scrollHeight, behavior: "auto" });
      return;
    }
    el.scrollTo({ top: el.scrollHeight, behavior: controller.isRunning ? "auto" : "smooth" });
  }, [controller.messages.length, lastMsgContent, controller.isRunning]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distance < 100;
    setShowJump(distance > 220);
  };

  const handleSend = () => {
    if (controller.isRunning) return;
    if (!input.trim() && files.length === 0) return;
    const text = input;
    const pending = files;
    setInput("");
    setFiles([]);
    const remainingPreviewUrls = new Map(filePreviewUrlsRef.current);
    for (const file of pending) {
    const previewUrl = remainingPreviewUrls.get(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    remainingPreviewUrls.delete(file);
    }
    filePreviewUrlsRef.current = remainingPreviewUrls;
    setFilePreviewUrls(remainingPreviewUrls);
    stickToBottomRef.current = true;
    controller.sendMessage(text, pending);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const addFiles = (picked: File[]) => {
    if (picked.length === 0) return;
    const merged = [...files];
    const nextPreviewUrls = new Map(filePreviewUrlsRef.current);
    let total = merged.reduce((sum, f) => sum + f.size, 0);
    for (const file of picked) {
      if (merged.length >= MAX_ATTACHMENTS) {
        controller.notify(`You can attach up to ${MAX_ATTACHMENTS} files per message.`, { tone: "error" });
        break;
      }
      if (file.size > MAX_FILE_BYTES) {
        controller.notify(`${file.name} exceeds the 15 MB per-file limit.`, { tone: "error" });
        continue;
      }
      if (total + file.size > MAX_TOTAL_BYTES) {
        controller.notify("Total attachments cannot exceed 20 MB.", { tone: "error" });
        break;
      }
      merged.push(file);
      if (file.type.startsWith("image/")) {
        nextPreviewUrls.set(file, URL.createObjectURL(file));
      }
      total += file.size;
    }
    filePreviewUrlsRef.current = nextPreviewUrls;
    setFilePreviewUrls(nextPreviewUrls);
    setFiles(merged);
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.files.length === 0) return;
    e.preventDefault();
    setIsDraggingFiles(false);
    addFiles(Array.from(e.dataTransfer.files));
  };

  const removeFile = (index: number) => {
    const file = files[index];
    const nextPreviewUrls = new Map(filePreviewUrlsRef.current);
    if (file) {
      const previewUrl = nextPreviewUrls.get(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      nextPreviewUrls.delete(file);
    }
    filePreviewUrlsRef.current = nextPreviewUrls;
    setFilePreviewUrls(nextPreviewUrls);
    setFiles((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      controller.notify("Voice dictation is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const rec = new Ctor();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (transcript) {
          setInput((curr) => (curr.trim() ? `${curr.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
        controller.notify("Microphone access was unavailable or interrupted.");
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      controller.notify("Could not start voice dictation.");
    }
  };

  const copyMessage = async (msg: Message) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      controller.notify("Could not copy to clipboard.", { tone: "error" });
    }
  };

  const isLiveEngine = controller.enginePreference === "auto" && controller.health.agentConfigured;
  const lastAssistantId = [...controller.messages].reverse().find((m) => m.role === "assistant")?.id;
  const showFollowUps =
    !controller.isRunning &&
    controller.messages.length > 0 &&
    controller.messages.length <= 3 &&
    Boolean(controller.workspace.draft.body);

  const followUpPrompts = [
    "Adapt this draft for the UK",
    "Shorten this into an X post",
    "Change our positioning to Context-first brand intelligence for ambitious teams",
  ];

  return (
    <section className="relative flex h-full min-w-0 flex-1 flex-col bg-white">
      {/* Single sleek 52px header */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[#EAE8E2] bg-white/95 px-4 backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open sidebar"
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#F3F2EE] hover:text-[#18181B]",
              sidebarOpen && "md:hidden",
            )}
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.65} />
          </button>

          {editingTitle && controller.activeConversationId ? (
            <input
              type="text"
              value={titleDraft}
              autoFocus
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (controller.activeConversationId) {
                  void controller.renameConversation(controller.activeConversationId, titleDraft);
                }
                setEditingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (controller.activeConversationId) {
                    void controller.renameConversation(controller.activeConversationId, titleDraft);
                  }
                  setEditingTitle(false);
                } else if (e.key === "Escape") {
                  setTitleDraft(controller.activeTitle);
                  setEditingTitle(false);
                }
              }}
              aria-label="Conversation title"
              className="h-7 min-w-0 max-w-[260px] rounded-md border border-[#1B3B32]/40 px-2 text-[14px] font-medium text-[#18181B] outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                if (controller.activeConversationId) {
                  setTitleDraft(controller.activeTitle);
                  setEditingTitle(true);
                }
              }}
              title={controller.activeConversationId ? "Click to rename" : undefined}
              className="truncate rounded-md px-1.5 py-1 text-[14px] font-medium tracking-[-0.01em] text-[#18181B] transition hover:bg-[#F5F4F0]"
            >
              {controller.activeTitle}
            </button>
          )}

          {controller.parentConversationId && (
            <span className="hidden items-center gap-1 rounded-full bg-[#F4F3EF] px-2 py-0.5 text-[11px] text-[#52525B] sm:inline-flex">
              <GitBranch className="h-3 w-3" /> Branch
            </span>
          )}

          <span
            className="hidden items-center gap-1.5 pl-1 text-[11.5px] text-[#71717A] sm:inline-flex"
            title="Shared state sync status"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                controller.isRunning
                  ? "animate-subtle-pulse bg-[#1B3B32]"
                  : controller.syncState === "saving"
                    ? "animate-subtle-pulse bg-[#D97706]"
                    : controller.syncState === "error"
                      ? "bg-[#DC2626]"
                      : "bg-[#16A34A]",
              )}
            />
            {!compact && (
              <span>
                {controller.isRunning
                  ? "Streaming"
                  : controller.syncState === "saving"
                    ? "Saving"
                    : controller.syncState === "error"
                      ? "Sync issue"
                      : "Synced"}
              </span>
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Unified 3-mode view switcher on desktop */}
          <div
            className="hidden items-center rounded-lg border border-[#E6E4DE] bg-[#F5F4F0] p-0.5 lg:flex"
            role="group"
            aria-label="Workspace layout"
          >
            {(
              [
                { id: "split", label: "Split", icon: Columns2 },
                { id: "focus", label: "Focus", icon: Maximize2 },
                { id: "canvas", label: "Canvas", icon: SquarePen },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeViewMode(id)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition",
                    active
                      ? "bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[#52525B] hover:text-[#18181B]",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
                  {!compact && <span>{label}</span>}
                </button>
              );
            })}
          </div>

          {/* Open workbench button in Focus mode or on < lg screens */}
          <button
            type="button"
            onClick={() => onOpenWorkbench("artifact")}
            aria-label="Open workspace panel"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E4E2DC] bg-white px-2.5 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F5F4F0] hover:text-[#18181B]",
              viewMode === "focus" ? "flex" : "flex lg:hidden",
            )}
          >
            <PanelRight className="h-3.5 w-3.5" strokeWidth={1.65} />
            <span className="hidden sm:inline">Artifact</span>
          </button>
        </div>
      </header>

      {/* Messages area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {controller.messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-[660px] flex-col justify-center px-5 py-12">
            <div className="animate-fade-up">
              <SiaMark size="lg" />
              <h1 className="mt-5 font-serif text-[32px] font-normal leading-[1.18] tracking-[-0.02em] text-[#18181B] sm:text-[36px]">
                What are we shaping today?
              </h1>
              <p className="mt-2.5 max-w-[500px] text-[14.5px] leading-relaxed text-[#52525B]">
                Grounded in <span className="font-medium text-[#18181B]">{controller.brand.name}</span>{" "}
                ({controller.activeMode === "presence" ? "Presence OS" : "Global OS"}) with{" "}
                {controller.brand.markets.length || 0} active{" "}
                {controller.brand.markets.length === 1 ? "market" : "markets"}. Every draft and memory update stays
                editable in shared state.
              </p>

              <div className={cn("mt-8 grid gap-2.5", compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2")}>
                {WORKFLOW_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => void controller.applyTemplate(tpl.id, true)}
                    className="group flex flex-col items-start rounded-xl border border-[#E6E4DE] bg-[#FAF9F6]/70 p-4 text-left transition hover:border-[#C8D7D1] hover:bg-white hover:shadow-[0_2px_10px_rgba(24,24,27,0.04)]"
                  >
                    <span className="text-[11px] font-medium text-[#71717A]">{tpl.category}</span>
                    <span className="mt-1 flex w-full items-center justify-between gap-2 text-[14px] font-medium text-[#18181B]">
                      {tpl.name}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA] transition group-hover:translate-x-0.5 group-hover:text-[#1B3B32]" />
                    </span>
                    <span className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#52525B]">
                      {tpl.description}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {[
                  "What is in my brand memory?",
                  "Remember that our brand voice is crisp, calm, and editorial",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => controller.sendMessage(sample)}
                    className="rounded-full border border-[#E6E4DE] bg-white px-3 py-1.5 text-[12px] text-[#52525B] transition hover:border-[#CBC8BE] hover:bg-[#FAF9F6] hover:text-[#18181B]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className={cn("mx-auto w-full max-w-[700px] space-y-7 px-5 py-7", compact && "px-4 py-5")}>
            {controller.messages.map((msg) => {
              if (msg.role === "user") {
                const isEditing = editingMessageId === msg.id;
                return (
                  <div key={msg.id} className="animate-fade-up group flex flex-col items-end">
                    {isEditing ? (
                      <div className="w-full max-w-[90%] rounded-2xl border border-[#1B3B32]/35 bg-[#FAF9F6] p-3">
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={3}
                          autoFocus
                          aria-label="Edit message to create branch"
                          className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-[#18181B] outline-none"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-[#71717A]">
                            <GitBranch className="h-3 w-3" /> Saves as a new branch
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingMessageId(null)}
                              className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#52525B] hover:bg-[#EAE8E2]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = editingText;
                                setEditingMessageId(null);
                                void controller.editAndBranch(msg.id, next);
                              }}
                              className="rounded-lg bg-[#1B3B32] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#244D41]"
                            >
                              Save & branch
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {msg.attachments.length > 0 && (
                          <div className="mb-1.5 flex max-w-[85%] flex-wrap justify-end gap-1.5">
                            {msg.attachments.map((att) => (
                              att.previewDataUrl ? (
                                <a
                                  key={att.id}
                                  href={att.previewDataUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={`Open preview of ${att.name}`}
                                  className="group/attachment overflow-hidden rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] text-left"
                                >
                                  <span className="relative block h-20 w-32">
                                    <Image
                                      src={att.previewDataUrl}
                                      alt={`Preview of ${att.name}`}
                                      fill
                                      sizes="128px"
                                      unoptimized
                                      className="object-cover"
                                    />
                                  </span>
                                  <span className="flex max-w-32 items-center gap-1.5 px-2 py-1 text-[11px] text-[#3F3F46]">
                                    <ImageIcon className="h-3 w-3 shrink-0 text-[#71717A]" />
                                    <span className="truncate">{att.name}</span>
                                  </span>
                                </a>
                              ) : isPdfFile(att.mimeType, att.name) ? (
                                <div
                                  key={att.id}
                                  className="flex max-w-[240px] items-center gap-2.5 rounded-xl border border-[#E6E4DE] bg-[#FAF9F6] px-3 py-2 text-left"
                                >
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                                    <FileText className="h-4 w-4" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate text-[12px] font-medium text-[#27272A]">{att.name}</span>
                                    <span className="mt-0.5 block text-[10.5px] text-[#71717A]">
                                      PDF document · {formatBytes(att.size)}
                                    </span>
                                  </span>
                                </div>
                              ) : (
                                <span
                                  key={att.id}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E2DC] bg-[#FAF9F6] px-2.5 py-1 text-[12px] text-[#3F3F46]"
                                >
                                  {att.kind === "image" ? (
                                    <ImageIcon className="h-3.5 w-3.5 text-[#71717A]" />
                                  ) : (
                                    <FileText className="h-3.5 w-3.5 text-[#71717A]" />
                                  )}
                                  <span className="max-w-[160px] truncate">{att.name}</span>
                                  <span className="text-[11px] text-[#71717A]">{formatBytes(att.size)}</span>
                                </span>
                              )
                            ))}
                          </div>
                        )}
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#F3F2EE] px-4 py-3 text-[14.5px] leading-[1.6] text-[#18181B]">
                          <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                        </div>
                        <div className="mt-1 flex items-center gap-1 pr-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                          <span className="mr-1 text-[11px] text-[#A1A1AA]">{formatTime(msg.createdAt)}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMessageId(msg.id);
                              setEditingText(msg.content);
                            }}
                            aria-label="Edit and branch message"
                            title="Edit & branch"
                            className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F3F2EE] hover:text-[#18181B]"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyMessage(msg)}
                            aria-label="Copy message"
                            title="Copy"
                            className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F3F2EE] hover:text-[#18181B]"
                          >
                            {copiedId === msg.id ? <Check className="h-3 w-3 text-[#166534]" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              }

              // Assistant message
              const linkedRun = msg.runId ? controller.runs.find((r) => r.id === msg.runId) : undefined;
              const linkedArtifact = msg.artifactId
                ? controller.outputs.find((o) => o.id === msg.artifactId)
                : undefined;
              const isStreaming = msg.status === "streaming";
              const isError = msg.status === "error";
              const isLastAssistant = msg.id === lastAssistantId;

              return (
                <div key={msg.id} className="animate-fade-up group flex items-start gap-3.5">
                  <SiaMark size="sm" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#18181B]">SIA</span>
                      <span className="text-[11px] text-[#A1A1AA]">{formatTime(msg.createdAt)}</span>
                      {msg.status === "stopped" && (
                        <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10.5px] font-medium text-[#52525B]">
                          Stopped
                        </span>
                      )}
                    </div>

                    {linkedRun && (
                      <InlineRunStrip
                        key={linkedRun.id}
                        run={linkedRun}
                        isStreaming={isStreaming}
                      />
                    )}

                    {isError ? (
                      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-[13.5px] text-[#7F1D1D]">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-[#991B1B]">Unable to complete this run</p>
                            <p className="mt-1 leading-relaxed text-[#7F1D1D]/90">{msg.content}</p>
                            {isLastAssistant && (
                              <button
                                type="button"
                                onClick={controller.retry}
                                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#991B1B] transition hover:bg-[#FEE2E2]/50"
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Retry
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : msg.content ? (
                      <div className="relative">
                        <MarkdownContent content={msg.content} />
                        {isStreaming && (
                          <span className="animate-subtle-pulse ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 rounded-sm bg-[#1B3B32]" />
                        )}
                      </div>
                    ) : isStreaming ? (
                      <div className="flex items-center gap-2 py-1 text-[13.5px] text-[#71717A]">
                        <span className="animate-subtle-pulse h-2 w-2 rounded-full bg-[#1B3B32]" />
                        <span>{controller.activityLabel || "Thinking…"}</span>
                      </div>
                    ) : null}

                    {msg.memoryProposal && (
                      <MemoryChangeCard
                        proposal={msg.memoryProposal}
                        onAction={(action) => void controller.resolveMemoryProposal(msg.id, action)}
                      />
                    )}

                    {linkedArtifact && (
                      <InlineArtifactCard
                        artifact={linkedArtifact}
                        isSelected={controller.workspace.selectedOutputId === linkedArtifact.id}
                        onOpen={() => {
                          controller.openOutputInWorkspace(linkedArtifact);
                          onOpenWorkbench("artifact");
                        }}
                      />
                    )}

                    {!isStreaming && !isError && msg.content && (
                      <div className="mt-2 flex items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void copyMessage(msg)}
                          aria-label="Copy response"
                          title="Copy"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-[#166534]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.65} />
                          )}
                        </button>
                        {isLastAssistant && (
                          <button
                            type="button"
                            onClick={controller.regenerate}
                            aria-label="Regenerate response"
                            title="Regenerate"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.65} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void controller.setMessageFeedback(msg.id, "up")}
                          aria-label="Helpful response"
                          aria-pressed={msg.feedback === "up"}
                          title="Helpful"
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-md transition hover:bg-[#F3F2EE]",
                            msg.feedback === "up" ? "text-[#1B3B32] bg-[#EEF3F1]" : "text-[#71717A] hover:text-[#18181B]",
                          )}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" strokeWidth={1.65} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void controller.setMessageFeedback(msg.id, "down")}
                          aria-label="Not helpful response"
                          aria-pressed={msg.feedback === "down"}
                          title="Not helpful"
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-md transition hover:bg-[#F3F2EE]",
                            msg.feedback === "down" ? "text-[#991B1B] bg-[#FEF2F2]" : "text-[#71717A] hover:text-[#18181B]",
                          )}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" strokeWidth={1.65} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {showFollowUps && (
              <div className="flex flex-wrap gap-1.5 pl-9">
                {followUpPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => controller.sendMessage(prompt)}
                    className="rounded-full border border-[#E6E4DE] bg-white px-3 py-1.5 text-[12px] text-[#52525B] transition hover:border-[#C8D7D1] hover:bg-[#F5F9F7] hover:text-[#1B3B32]"
                  >
                    {prompt.length > 42 ? "Propose a positioning update…" : prompt}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Jump to latest */}
      {showJump && (
        <button
          type="button"
          onClick={() => {
            stickToBottomRef.current = true;
            scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
          }}
          aria-label="Scroll to latest message"
          className="absolute bottom-[132px] left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#E2E0D8] bg-white px-3 py-1.5 text-[12px] font-medium text-[#3F3F46] shadow-md transition hover:bg-[#FAF9F6]"
        >
          <ArrowDown className="h-3.5 w-3.5" /> Latest
        </button>
      )}

      {/* Composer */}
      <div className="shrink-0 bg-gradient-to-t from-white via-white to-white/80 px-4 pb-3.5 pt-2">
        <div className="mx-auto max-w-[700px]">
          <div
            onDragOver={(e) => {
              if (Array.from(e.dataTransfer.types).includes("Files")) {
                e.preventDefault();
                setIsDraggingFiles(true);
              }
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={handleDrop}
            className={cn(
              "rounded-2xl border bg-white shadow-[0_2px_14px_-4px_rgba(24,24,27,0.06)] transition focus-within:border-[#1B3B32]/45 focus-within:ring-3 focus-within:ring-[#1B3B32]/[0.07]",
              isDraggingFiles ? "border-[#1B3B32] ring-3 ring-[#1B3B32]/[0.10]" : "border-[#DFDDD5]",
            )}
          >
            {isDraggingFiles && (
              <p className="border-b border-[#E6E4DE] bg-[#F5F9F7] px-3.5 py-2 text-[12px] font-medium text-[#1B3B32]">
                Drop files to attach them
              </p>
            )}
            {files.length > 0 && (
              <div className="flex flex-wrap gap-2 border-b border-[#F0EEE9] px-3.5 py-2.5">
                {files.map((file, idx) => {
                  const previewUrl = filePreviewUrls.get(file);
                  return (
                  <div
                    key={`${file.name}-${idx}`}
                    className="relative w-[124px] overflow-hidden rounded-xl border border-[#E6E4DE] bg-[#FAF9F6]"
                  >
                    {previewUrl ? (
                      <div className="relative h-[72px] w-full">
                        <Image
                          src={previewUrl}
                          alt={`Preview of ${file.name}`}
                          fill
                          sizes="124px"
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ) : isPdfFile(file.type, file.name) ? (
                      <div className="flex h-[72px] items-center justify-center gap-2 bg-[#FEF2F2] text-[#B91C1C]">
                        <FileText className="h-5 w-5" />
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold tracking-wide">PDF</span>
                      </div>
                    ) : (
                      <div className="flex h-[72px] items-center justify-center bg-white text-[#1B3B32]">
                        {file.type.startsWith("audio/") ? (
                          <Mic className="h-5 w-5" />
                        ) : (
                          <FileText className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Remove ${file.name}`}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-[#52525B] shadow-sm hover:bg-white hover:text-[#18181B]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <div className="px-2 py-1.5">
                      <p className="truncate text-[11.5px] font-medium text-[#27272A]" title={file.name}>
                        {file.name}
                      </p>
                      <p className="text-[10.5px] text-[#71717A]">
                        {isPdfFile(file.type, file.name) ? "PDF document · " : ""}
                        {formatBytes(file.size)}
                      </p>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            {isListening && (
              <div
                role="status"
                aria-live="polite"
                className="mx-3.5 mt-2 inline-flex items-center gap-2 rounded-full bg-[#FEF2F2] px-3 py-1.5 text-[12px] font-medium text-[#B91C1C]"
              >
                <span className="flex h-3 items-center gap-0.5" aria-hidden="true">
                  <span className="animate-voice-wave h-2.5 w-0.5 rounded-full bg-current" />
                  <span className="animate-voice-wave h-3 w-0.5 rounded-full bg-current [animation-delay:120ms]" />
                  <span className="animate-voice-wave h-2 w-0.5 rounded-full bg-current [animation-delay:240ms]" />
                </span>
                Listening… speak now
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Ask SIA to draft, adapt for a market, or update brand memory…"
              aria-label="Message SIA"
              className="block w-full resize-none bg-transparent px-4 pb-2 pt-3.5 text-[14.5px] leading-[1.55] text-[#18181B] placeholder:text-[#8E8E93] focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
              <div className="flex min-w-0 flex-wrap items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFilePick}
                  className="hidden"
                  aria-label="Attach files"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach file"
                  title="Attach file (up to 5 files)"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#52525B] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
                >
                  <Paperclip className="h-4 w-4" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={toggleVoice}
                  aria-label={isListening ? "Stop voice dictation" : "Start voice dictation"}
                  aria-pressed={isListening}
                  title={isListening ? "Stop listening" : "Voice dictation"}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg transition",
                    isListening
                      ? "bg-[#FEE2E2] text-[#B91C1C]"
                      : "text-[#52525B] hover:bg-[#F3F2EE] hover:text-[#18181B]",
                  )}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" strokeWidth={1.7} />}
                </button>

                <span className="mx-1 hidden h-4 w-px bg-[#E6E4DE] sm:inline-block" />

                {/* Inline shared-state selectors */}
                <div className="relative inline-flex items-center">
                  <select
                    aria-label="Output format"
                    value={controller.workspace.outputFormat}
                    onChange={(e) => controller.updateWorkspace({ outputFormat: e.target.value as OutputFormat }, true)}
                    className="h-7 appearance-none rounded-md border border-transparent bg-[#F6F5F1] pl-2.5 pr-6 text-[12px] font-medium text-[#3F3F46] transition hover:border-[#DDDAD2] hover:bg-[#EFECE6] focus:border-[#1B3B32]/40 focus:outline-none"
                  >
                    {FORMAT_LIST.map((f) => (
                      <option key={f} value={f}>
                        {FORMAT_META[f].shortLabel}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#71717A]" />
                </div>

                <div className="relative inline-flex items-center">
                  <select
                    aria-label="Target market"
                    value={controller.workspace.market}
                    onChange={(e) => controller.updateWorkspace({ market: e.target.value as Market }, true)}
                    className="h-7 appearance-none rounded-md border border-transparent bg-[#F6F5F1] pl-2.5 pr-6 text-[12px] font-medium text-[#3F3F46] transition hover:border-[#DDDAD2] hover:bg-[#EFECE6] focus:border-[#1B3B32]/40 focus:outline-none"
                  >
                    {MARKET_LIST.map((m) => (
                      <option key={m} value={m}>
                        {MARKET_SHORT[m]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#71717A]" />
                </div>

                {!compact && (
                  <div className="relative hidden items-center sm:inline-flex">
                    <select
                      aria-label="Tone"
                      value={controller.workspace.tone}
                      onChange={(e) => controller.updateWorkspace({ tone: e.target.value as Tone }, true)}
                      className="h-7 appearance-none rounded-md border border-transparent bg-[#F6F5F1] pl-2.5 pr-6 text-[12px] font-medium text-[#3F3F46] transition hover:border-[#DDDAD2] hover:bg-[#EFECE6] focus:border-[#1B3B32]/40 focus:outline-none"
                    >
                      {TONE_LIST.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#71717A]" />
                  </div>
                )}
              </div>

              {controller.isRunning ? (
                <button
                  type="button"
                  onClick={controller.stop}
                  aria-label="Stop generating"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#18181B] text-white transition hover:bg-zinc-700"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!input.trim() && files.length === 0}
                  aria-label="Send message"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B3B32] text-white transition hover:bg-[#244D41] disabled:bg-[#E7E5DD] disabled:text-[#A1A1AA]"
                >
                  <ArrowUp className="h-4 w-4" strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between px-1 text-[11.5px] text-[#71717A]">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 truncate transition hover:text-[#18181B]"
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", isLiveEngine ? "bg-[#16A34A]" : "bg-[#71717A]")} />
              <span className="truncate">
                {isLiveEngine
                  ? `AG-UI · ${controller.health.provider} (${controller.health.model})`
                  : "AG-UI · Built-in engine (no API key configured)"}
              </span>
            </button>
            <span className="hidden shrink-0 text-[#A1A1AA] sm:inline">Enter to send · Shift+Enter newline</span>
          </div>
        </div>
      </div>
    </section>
  );
}

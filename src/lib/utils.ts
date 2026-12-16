import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { BrandMemory, Draft, JsonPatchOp, OutputArtifact, OutputFormat, VoiceCheckResult } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function makeId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || "Just now";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SI";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function computeBrandCompleteness(brand: BrandMemory): { percent: number; filled: number; total: number } {
  const checks = [
    brand.name.trim().length > 0,
    brand.role.trim().length > 0,
    brand.description.trim().length > 0,
    brand.positioning.trim().length > 0,
    brand.audience.trim().length > 0,
    brand.voice.trim().length > 0,
    brand.products.trim().length > 0,
    brand.offers.trim().length > 0,
    brand.markets.length > 0,
    brand.wordsUse.length > 0,
    brand.wordsAvoid.length > 0,
    brand.stories.trim().length > 0,
    brand.proofPoints.trim().length > 0,
  ];
  const filled = checks.filter(Boolean).length;
  return {
    filled,
    total: checks.length,
    percent: Math.round((filled / checks.length) * 100),
  };
}

export function getFormatCharLimit(format: OutputFormat): number | null {
  if (format === "x") return 280;
  if (format === "linkedin") return 3000;
  return null;
}

export function composeDraftPlainText(draft: Draft, format: OutputFormat): string {
  const tags = draft.hashtags.length ? draft.hashtags.join(" ") : "";
  if (format === "x") {
    return [draft.body.trim(), tags].filter(Boolean).join("\n\n");
  }
  return [draft.title.trim(), draft.body.trim(), tags].filter(Boolean).join("\n\n");
}

export function checkBrandVoice(draft: Draft, brand: BrandMemory, format: OutputFormat): VoiceCheckResult {
  const fullText = composeDraftPlainText(draft, format).trim();
  const charLimit = getFormatCharLimit(format);
  if (!fullText) {
    return {
      matchedUse: [],
      flaggedAvoid: [],
      charCount: 0,
      wordCount: 0,
      charLimit,
      overLimit: false,
      score: "empty",
    };
  }
  const lowered = `${draft.title} ${draft.body}`.toLowerCase();
  const matchedUse = brand.wordsUse.filter((word) => {
    const clean = word.trim().toLowerCase();
    return clean.length > 0 && lowered.includes(clean);
  });
  const flaggedAvoid = brand.wordsAvoid.filter((word) => {
    const clean = word.trim().toLowerCase();
    if (!clean) return false;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(lowered);
  });
  const charCount = fullText.length;
  const wordCount = fullText.split(/\s+/).filter(Boolean).length;
  const overLimit = charLimit !== null && charCount > charLimit;
  return {
    matchedUse,
    flaggedAvoid,
    charCount,
    wordCount,
    charLimit,
    overLimit,
    score: flaggedAvoid.length > 0 || overLimit ? "review" : "aligned",
  };
}

export function formatArtifactMarkdown(artifact: Pick<OutputArtifact, "title" | "body" | "hashtags" | "format" | "market" | "tone" | "brandName" | "version" | "status">): string {
  const meta = [
    `---`,
    `brand: ${artifact.brandName}`,
    `format: ${artifact.format}`,
    `market: ${artifact.market}`,
    `tone: ${artifact.tone}`,
    `version: v${artifact.version}`,
    `status: ${artifact.status}`,
    `---`,
  ].join("\n");
  const tags = artifact.hashtags.length ? `\n\n${artifact.hashtags.join(" ")}` : "";
  return `${meta}\n\n# ${artifact.title}\n\n${artifact.body}${tags}\n`;
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sia-artifact"
  );
}

/**
 * Minimal, immutable RFC 6902 JSON Patch applicator restricted to safe object keys.
 */
export function applyJsonPatch<T>(target: T, ops: JsonPatchOp[]): T {
  const root = structuredClone(target) as Record<string, unknown>;
  for (const op of ops) {
    if (!op.path.startsWith("/")) continue;
    const segments = op.path
      .slice(1)
      .split("/")
      .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"));
    if (segments.some((s) => s === "__proto__" || s === "constructor" || s === "prototype")) {
      continue;
    }
    let cursor: unknown = root;
    for (let i = 0; i < segments.length - 1; i++) {
      if (cursor === null || typeof cursor !== "object") {
        cursor = null;
        break;
      }
      const key = segments[i];
      if (Array.isArray(cursor)) {
        cursor = cursor[Number(key)];
      } else {
        const rec = cursor as Record<string, unknown>;
        if (rec[key] === undefined || rec[key] === null) {
          rec[key] = {};
        }
        cursor = rec[key];
      }
    }
    if (cursor === null || typeof cursor !== "object") continue;
    const leaf = segments[segments.length - 1];
    if (Array.isArray(cursor)) {
      if (op.op === "add" && leaf === "-") {
        cursor.push(op.value);
      } else {
        const idx = Number(leaf);
        if (Number.isInteger(idx) && idx >= 0) {
          if (op.op === "add") cursor.splice(idx, 0, op.value);
          else if (op.op === "replace") cursor[idx] = op.value;
          else if (op.op === "remove") cursor.splice(idx, 1);
        }
      }
    } else {
      const rec = cursor as Record<string, unknown>;
      if (op.op === "remove") delete rec[leaf];
      else rec[leaf] = op.value;
    }
  }
  return root as T;
}

export interface DiffLine {
  type: "same" | "add" | "remove";
  text: string;
}

/**
 * Clean LCS-based paragraph/line diff for side-by-side & inline artifact version comparison.
 */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "remove", text: a[i] });
      i++;
    } else {
      result.push({ type: "add", text: b[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: "remove", text: a[i++] });
  }
  while (j < n) {
    result.push({ type: "add", text: b[j++] });
  }
  return result;
}

export function normalizeHashtags(raw: string[] | string): string[] {
  const items = Array.isArray(raw) ? raw : raw.split(/[\s,]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().replace(/^#+/, "").replace(/[^a-zA-Z0-9_]/g, "");
    if (!cleaned) continue;
    const tag = `#${cleaned}`;
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(tag);
    }
  }
  return out.slice(0, 12);
}

export function isTextReadableFile(file: File): boolean {
  if (file.type.startsWith("text/")) return true;
  if (["application/json", "application/xml", "application/javascript"].includes(file.type)) return true;
  return /\.(txt|md|markdown|csv|json|yaml|yml|log)$/i.test(file.name);
}

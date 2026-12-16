import type { BrandMemory, ChatAttachment, EnginePreference, Message, SharedState, WorkspaceBrief } from "@/lib/types";
import { isTextReadableFile, makeId } from "@/lib/utils";
import type { AgUiWireEvent } from "./protocol";

export const MAX_ATTACHMENTS = 5;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function makeImagePreview(file: File): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return undefined;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (error) {
    console.warn(`Could not create an image preview for ${file.name}.`, error);
    return undefined;
  }

  try {
    const scale = Math.min(1, 320 / bitmap.width, 220 / bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return undefined;

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const previewDataUrl = canvas.toDataURL("image/jpeg", 0.62);
    if (previewDataUrl.length > 80_000) {
      console.warn(`The image preview for ${file.name} exceeded the local preview size limit.`);
      return undefined;
    }
    return previewDataUrl;
  } catch (error) {
    console.warn(`Could not encode an image preview for ${file.name}.`, error);
    return undefined;
  } finally {
    bitmap.close();
  }
}

export async function prepareAttachment(file: File): Promise<{
  meta: ChatAttachment;
  part: Record<string, unknown>;
}> {
  const mimeType = file.type || "application/octet-stream";
  const kind: ChatAttachment["kind"] = mimeType.startsWith("image/")
    ? "image"
    : mimeType.startsWith("audio/")
      ? "audio"
      : mimeType.includes("pdf") || isTextReadableFile(file)
        ? "document"
        : "file";

  let textExcerpt: string | undefined;
  if (isTextReadableFile(file) && file.size <= 512 * 1024) {
    const raw = await file.text();
    textExcerpt = raw.slice(0, 12_000);
  }
  const previewDataUrl = await makeImagePreview(file);

  const meta: ChatAttachment = {
    id: makeId("att"),
    name: file.name,
    mimeType,
    size: file.size,
    kind,
    textExcerpt,
    ...(previewDataUrl ? { previewDataUrl } : {}),
  };

  // Only base64-encode modest images/PDFs when sending to multimodal models to keep payloads snappy.
  let base64: string | undefined;
  if (!textExcerpt && (mimeType.startsWith("image/") || mimeType === "application/pdf") && file.size <= 5 * 1024 * 1024) {
    base64 = toBase64(new Uint8Array(await file.arrayBuffer()));
  }

  const part: Record<string, unknown> = {
    type: kind === "file" ? "document" : kind,
    ...(base64 ? { source: { type: "data", value: base64, mimeType } } : {}),
    mimeType,
    metadata: {
      name: file.name,
      size: file.size,
      ...(textExcerpt ? { textExcerpt } : {}),
    },
  };

  return { meta, part };
}

export function buildSharedState(brand: BrandMemory, workspace: WorkspaceBrief): SharedState {
  const hasDraft = Boolean(workspace.draft.title.trim() || workspace.draft.body.trim());
  return {
    brand,
    workspace: {
      topic: workspace.topic,
      audience: workspace.audience,
      tone: workspace.tone,
      platform: workspace.platform,
      outputFormat: workspace.outputFormat,
      market: workspace.market,
      draft: hasDraft ? workspace.draft : null,
    },
  };
}

export interface StreamAgUiOptions {
  threadId: string;
  runId: string;
  history: Message[];
  prompt: string;
  promptMessageId: string;
  attachmentParts?: Array<Record<string, unknown>>;
  brand: BrandMemory;
  workspace: WorkspaceBrief;
  enginePreference: EnginePreference;
  regenerate?: boolean;
  allowSimulatedError?: boolean;
  signal: AbortSignal;
}

export async function* streamAgUi(options: StreamAgUiOptions): AsyncGenerator<AgUiWireEvent> {
  const historyMessages = options.history
    .filter((m) => m.id !== options.promptMessageId && m.status !== "streaming" && m.status !== "error")
    .slice(-24)
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.attachments.length
        ? `${m.content}\n[Previously attached: ${m.attachments.map((a) => a.name).join(", ")}]`
        : m.content,
    }));

  const currentContent =
    options.attachmentParts && options.attachmentParts.length > 0
      ? [{ type: "text", text: options.prompt || "Please review the attached file(s)." }, ...options.attachmentParts]
      : options.prompt;

  const response = await fetch("/api/ag-ui", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    signal: options.signal,
    body: JSON.stringify({
      threadId: options.threadId,
      runId: options.runId,
      messages: [...historyMessages, { id: options.promptMessageId, role: "user", content: currentContent }],
      state: buildSharedState(options.brand, options.workspace),
      tools: [],
      context: [],
      forwardedProps: {
        enginePreference: options.enginePreference,
        regenerate: Boolean(options.regenerate),
        allowSimulatedError: options.allowSimulatedError ?? true,
      },
    }),
  });

  if (!response.ok) {
    let detail = `AG-UI endpoint returned HTTP ${response.status}.`;
    try {
      const payload = (await response.json()) as { detail?: string; error?: string };
      detail = payload.detail || payload.error || detail;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(detail);
  }

  if (!response.body) {
    throw new Error("AG-UI endpoint returned an empty response stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const dataLines = block
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim());
        if (dataLines.length === 0) continue;
        const raw = dataLines.join("\n");
        if (!raw || raw === "[DONE]") continue;
        try {
          const parsed = JSON.parse(raw) as AgUiWireEvent;
          if (parsed && typeof parsed.type === "string") {
            yield parsed;
          }
        } catch {
          // skip malformed SSE frame
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

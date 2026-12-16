import { NextResponse } from "next/server";
import {
  isWebResearchPrompt,
  runBuiltInAgUi,
  runLiveProviderAgUi,
  type ExtractedAttachment,
  type NormalizedAgentInput,
} from "@/lib/ag-ui/engine";
import { encodeSseEvent, resolveEngineConfig } from "@/lib/ag-ui/protocol";
import { runAgentInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLen = Number(contentLength);
    if (!Number.isFinite(parsedLen) || parsedLen < 0) {
      return NextResponse.json({ detail: "Invalid Content-Length header." }, { status: 400 });
    }
    if (parsedLen > MAX_BODY_BYTES) {
      return NextResponse.json({ detail: "AG-UI request exceeds the 25 MB limit." }, { status: 413 });
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ detail: "Unable to read request body." }, { status: 400 });
  }
  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ detail: "AG-UI request exceeds the 25 MB limit." }, { status: 413 });
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ detail: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = runAgentInputSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        detail: "Invalid AG-UI RunAgentInput or SharedState contract.",
        issues: parsed.error.issues.slice(0, 8).map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 422 },
    );
  }

  const data = parsed.data;
  const preference = data.forwardedProps?.enginePreference ?? "auto";
  const engineConfig = resolveEngineConfig();
  const latestUserPrompt = [...data.messages].reverse().find((message) => message.role === "user");
  const latestUserText =
    typeof latestUserPrompt?.content === "string"
      ? latestUserPrompt.content
      : (latestUserPrompt?.content ?? [])
          .map((part) => (part.type === "text" ? part.text : ""))
          .join("\n");

  // Optional transparent proxy to the companion FastAPI + Pydantic AI AGUIAdapter backend.
  if (preference === "auto" && engineConfig.engine === "pydantic-ai" && engineConfig.pydanticProxyUrl) {
    if (isWebResearchPrompt(latestUserText)) {
      return NextResponse.json(
        {
          detail:
            "Live web research needs a native Gemini or OpenRouter provider. Disable the Pydantic AI proxy and configure `GEMINI_API_KEY` or `OPENROUTER_API_KEY` with a supported model.",
        },
        { status: 400 },
      );
    }
    try {
      const upstream = await fetch(engineConfig.pydanticProxyUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: rawText,
        signal: request.signal,
      });
      if (!upstream.ok || !upstream.body) {
        const detail = (await upstream.text()).slice(0, 300) || `Pydantic AI backend returned ${upstream.status}.`;
        return NextResponse.json({ detail }, { status: upstream.status || 502 });
      }
      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    } catch (err) {
      return NextResponse.json(
        {
          detail: `Could not reach PYDANTIC_AGUI_URL (${err instanceof Error ? err.message : "connection error"}). Switch to Built-in Engine or start the FastAPI server.`,
        },
        { status: 502 },
      );
    }
  }

  const normalizedMessages: NormalizedAgentInput["messages"] = data.messages.map((msg) => {
    if (typeof msg.content === "string") {
      return { id: msg.id, role: msg.role, text: msg.content, attachments: [] };
    }
    let text = "";
    const attachments: ExtractedAttachment[] = [];
    for (const part of msg.content) {
      if (part.type === "text") {
        text += (text ? "\n" : "") + part.text;
      } else {
        attachments.push({
          name: part.metadata?.name ?? "attachment",
          mimeType: part.source?.mimeType ?? part.mimeType ?? "application/octet-stream",
          size: part.metadata?.size ?? 0,
          kind: part.type,
          textExcerpt: part.metadata?.textExcerpt,
          base64: part.source?.value ?? part.data,
        });
      }
    }
    return { id: msg.id, role: msg.role, text, attachments };
  });

  const normalized: NormalizedAgentInput = {
    threadId: data.threadId,
    runId: data.runId,
    messages: normalizedMessages,
    state: data.state,
    regenerate: Boolean(data.forwardedProps?.regenerate),
    allowSimulatedError: data.forwardedProps?.allowSimulatedError ?? true,
  };

  const encoder = new TextEncoder();
  const abortController = new AbortController();
  request.signal.addEventListener("abort", () => abortController.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const emit = (event: Parameters<typeof encodeSseEvent>[0]) => {
        if (closed || abortController.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(encodeSseEvent(event)));
        } catch {
          closed = true;
        }
      };

      try {
        if (preference === "auto" && engineConfig.agentConfigured && engineConfig.apiKey) {
          await runLiveProviderAgUi(normalized, engineConfig, emit, abortController.signal);
        } else {
          await runBuiltInAgUi(normalized, emit, abortController.signal);
        }
      } catch (err) {
        emit({
          type: "RUN_ERROR",
          code: "INTERNAL_RUN_ERROR",
          message: err instanceof Error ? err.message : "Unexpected error during agent run.",
        });
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

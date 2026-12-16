"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildSharedState, prepareAttachment, streamAgUi } from "@/lib/ag-ui/client";
import { TOOL_CATALOG, type CustomEngineMetaPayload, type CustomMemoryProposalPayload } from "@/lib/ag-ui/protocol";
import { createBlankWorkspace, FORMAT_META, getDefaultBrand, WORKFLOW_TEMPLATES } from "@/lib/defaults";
import type {
  AgentHealth,
  AgentRun,
  AgUiEventLog,
  BootstrapPayload,
  BrandMemory,
  BrandMode,
  ChatAttachment,
  ConversationDetail,
  ConversationSummary,
  Draft,
  EnginePreference,
  JsonPatchOp,
  MemoryChangeRecord,
  Message,
  OutputArtifact,
  RunStep,
  SharedState,
  ToastItem,
  ToolCall,
  WorkflowTemplate,
  WorkspaceBrief,
} from "@/lib/types";
import { applyJsonPatch, makeId } from "@/lib/utils";

export type SyncState = "synced" | "saving" | "error";

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "New conversation";
  return clean.length > 46 ? `${clean.slice(0, 45).trim()}…` : clean;
}

function sortConversations(list: ConversationSummary[]): ConversationSummary[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function useWorkspace(initialData: BootstrapPayload | null) {
  const fallbackGlobal = useMemo(() => getDefaultBrand("global"), []);
  const fallbackPresence = useMemo(() => getDefaultBrand("presence"), []);

  const [loading, setLoading] = useState(!initialData);
  const [brands, setBrands] = useState<Record<BrandMode, BrandMemory>>(
    initialData?.brands ?? { global: fallbackGlobal, presence: fallbackPresence },
  );
  const [activeMode, setActiveMode] = useState<BrandMode>(initialData?.activeMode ?? "global");
  const [conversations, setConversations] = useState<ConversationSummary[]>(initialData?.conversations ?? []);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialData?.activeConversationId ?? null,
  );
  const [activeTitle, setActiveTitle] = useState<string>(
    initialData?.activeConversation?.title ?? "New conversation",
  );
  const [parentConversationId, setParentConversationId] = useState<string | null>(
    initialData?.activeConversation?.parentConversationId ?? null,
  );
  const [workspace, setWorkspace] = useState<WorkspaceBrief>(
    initialData?.activeConversation?.workspace ??
      createBlankWorkspace(initialData?.brands[initialData.activeMode] ?? fallbackGlobal),
  );
  const [messages, setMessages] = useState<Message[]>(initialData?.activeConversation?.messages ?? []);
  const [runs, setRuns] = useState<AgentRun[]>(initialData?.activeConversation?.runs ?? []);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(
    initialData?.activeConversation?.runs[0]?.id ?? null,
  );
  const [outputs, setOutputs] = useState<OutputArtifact[]>(initialData?.outputs ?? []);
  const [health, setHealth] = useState<AgentHealth>(
    initialData?.health ?? {
      status: "ok",
      agentConfigured: false,
      engine: "built-in",
      provider: "Built-in AG-UI Engine",
      model: "sia-agui-engine-v1",
      pydanticProxyConfigured: false,
      dbOk: true,
    },
  );
  const [enginePreference, setEnginePreference] = useState<EnginePreference>("auto");
  const [isRunning, setIsRunning] = useState(false);
  const [activityLabel, setActivityLabel] = useState("");
  const [syncState, setSyncState] = useState<SyncState>("synced");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [searchResults, setSearchResults] = useState<ConversationSummary[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const runTokenRef = useRef(0);
  const workspaceSaveTimer = useRef<number | null>(null);
  const lastPromptRef = useRef<string>("");

  const brandsRef = useRef(brands);
  const activeModeRef = useRef(activeMode);
  const workspaceRef = useRef(workspace);
  const messagesRef = useRef(messages);
  const outputsRef = useRef(outputs);
  const activeConvIdRef = useRef(activeConversationId);
  const activeTitleRef = useRef(activeTitle);

  useEffect(() => {
    brandsRef.current = brands;
  }, [brands]);
  useEffect(() => {
    activeModeRef.current = activeMode;
  }, [activeMode]);
  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    outputsRef.current = outputs;
  }, [outputs]);
  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);
  useEffect(() => {
    activeTitleRef.current = activeTitle;
  }, [activeTitle]);

  const dismissToast = useCallback((id: string) => {
    setToasts((curr) => curr.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, opts?: { tone?: ToastItem["tone"]; actionLabel?: string; action?: () => void }) => {
      const id = makeId("toast");
      setToasts((curr) => [...curr.slice(-2), { id, message, ...opts }]);
      window.setTimeout(() => dismissToast(id), opts?.action ? 6500 : 3600);
    },
    [dismissToast],
  );

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    setBrands(data.brands);
    setActiveMode(data.activeMode);
    setConversations(data.conversations);
    setOutputs(data.outputs);
    setHealth(data.health);
    if (data.activeConversation) {
      setActiveConversationId(data.activeConversation.id);
      setActiveTitle(data.activeConversation.title);
      setParentConversationId(data.activeConversation.parentConversationId);
      setWorkspace(data.activeConversation.workspace);
      setMessages(data.activeConversation.messages);
      setRuns(data.activeConversation.runs);
      setSelectedRunId(data.activeConversation.runs[0]?.id ?? null);
    } else {
      setActiveConversationId(null);
      setActiveTitle("New conversation");
      setParentConversationId(null);
      setWorkspace(createBlankWorkspace(data.brands[data.activeMode]));
      setMessages([]);
      setRuns([]);
      setSelectedRunId(null);
    }
  }, []);

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/bootstrap");
        if (!res.ok) throw new Error("Failed to load workspace.");
        const data = (await res.json()) as BootstrapPayload;
        if (!cancelled) applyBootstrap(data);
      } catch {
        if (!cancelled) notify("Could not load saved workspace.", { tone: "error" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialData, applyBootstrap, notify]);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/ag-ui/health");
      if (res.ok) {
        const data = (await res.json()) as AgentHealth;
        setHealth(data);
      }
    } catch {
      // ignore
    }
  }, []);

  const persistWorkspace = useCallback(async (convId: string, nextWorkspace: WorkspaceBrief, extra?: { title?: string; preview?: string; brandMode?: BrandMode }) => {
    setSyncState("saving");
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(convId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspace: nextWorkspace, ...extra }),
      });
      if (!res.ok) throw new Error("Save failed");
      setSyncState("synced");
    } catch {
      setSyncState("error");
    }
  }, []);

  const scheduleWorkspaceSave = useCallback(
    (convId: string | null, nextWorkspace: WorkspaceBrief) => {
      if (!convId) return;
      if (workspaceSaveTimer.current) window.clearTimeout(workspaceSaveTimer.current);
      setSyncState("saving");
      workspaceSaveTimer.current = window.setTimeout(() => {
        void persistWorkspace(convId, nextWorkspace);
      }, 320);
    },
    [persistWorkspace],
  );

  const brand = brands[activeMode];
  const currentRun = useMemo(
    () => runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null,
    [runs, selectedRunId],
  );
  const selectedOutput = useMemo(
    () => outputs.find((o) => o.id === workspace.selectedOutputId) ?? null,
    [outputs, workspace.selectedOutputId],
  );

  // ---------- Brand Memory ----------
  const switchBrandMode = useCallback(
    async (mode: BrandMode) => {
      if (mode === activeModeRef.current) return;
      setActiveMode(mode);
      activeModeRef.current = mode;
      try {
        await fetch("/api/brand", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, setActive: true }),
        });
        if (activeConvIdRef.current) {
          void fetch(`/api/conversations/${encodeURIComponent(activeConvIdRef.current)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ brandMode: mode }),
          });
        }
        notify(`Switched to ${mode === "presence" ? "Presence OS" : "Global OS"} memory`);
      } catch {
        notify("Could not persist brand mode switch.", { tone: "error" });
      }
    },
    [notify],
  );

  const updateBrand = useCallback(
    async (
      patch: Partial<Omit<BrandMemory, "mode" | "updatedAt">>,
      targetMode?: BrandMode,
      silent = false,
    ) => {
      const mode = targetMode ?? activeModeRef.current;
      const nowIso = new Date().toISOString();
      const updatedBy = patch.updatedBy ?? "user";
      const changedKeys = Object.keys(patch).filter((k) => k !== "updatedBy" && k !== "lastUpdatedFields");
      const lastUpdatedFields = patch.lastUpdatedFields ?? (updatedBy === "sia" ? changedKeys : []);

      setBrands((curr) => ({
        ...curr,
        [mode]: {
          ...curr[mode],
          ...patch,
          updatedBy,
          lastUpdatedFields,
          updatedAt: nowIso,
        },
      }));
      setSyncState("saving");
      try {
        const res = await fetch("/api/brand", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            patch: { ...patch, updatedBy, lastUpdatedFields },
          }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as { brand: BrandMemory };
        setBrands((curr) => ({ ...curr, [mode]: data.brand }));
        setSyncState("synced");
        if (!silent) notify("Brand memory saved", { tone: "success" });
      } catch {
        setSyncState("error");
        notify("Failed to save brand memory.", { tone: "error" });
      }
    },
    [notify],
  );

  const resetBrand = useCallback(
    async (targetMode?: BrandMode) => {
      const mode = targetMode ?? activeModeRef.current;
      try {
        const res = await fetch("/api/brand/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as { brand: BrandMemory };
        setBrands((curr) => ({ ...curr, [mode]: data.brand }));
        notify(`Reset ${mode === "presence" ? "Presence OS" : "Global OS"} to Sorsiri defaults`);
      } catch {
        notify("Could not reset brand memory.", { tone: "error" });
      }
    },
    [notify],
  );

  // ---------- Workspace Brief & Draft ----------
  const updateWorkspace = useCallback(
    (patch: Partial<WorkspaceBrief>, immediate = false) => {
      setWorkspace((curr) => {
        const next: WorkspaceBrief = {
          ...curr,
          ...patch,
          ...(patch.outputFormat ? { platform: FORMAT_META[patch.outputFormat].platform } : {}),
          lastUpdatedFields: patch.lastUpdatedFields ?? [],
        };
        workspaceRef.current = next;
        if (immediate && activeConvIdRef.current) {
          void persistWorkspace(activeConvIdRef.current, next);
        } else {
          scheduleWorkspaceSave(activeConvIdRef.current, next);
        }
        return next;
      });
    },
    [persistWorkspace, scheduleWorkspaceSave],
  );

  const updateDraft = useCallback(
    (patch: Partial<Draft>, syncLinkedOutput = false) => {
      setWorkspace((curr) => {
        const nextDraft: Draft = { ...curr.draft, ...patch };
        const hasContent = Boolean(nextDraft.title.trim() || nextDraft.body.trim());
        const next: WorkspaceBrief = {
          ...curr,
          draft: nextDraft,
          status: hasContent ? "ready" : "idle",
          draftUpdatedBy: "user",
          lastUpdatedFields: [],
        };
        workspaceRef.current = next;
        scheduleWorkspaceSave(activeConvIdRef.current, next);
        if (syncLinkedOutput && curr.selectedOutputId && nextDraft.title.trim() && nextDraft.body.trim()) {
          const id = curr.selectedOutputId;
          setOutputs((list) =>
            list.map((item) =>
              item.id === id
                ? { ...item, title: nextDraft.title, body: nextDraft.body, hashtags: nextDraft.hashtags, updatedAt: new Date().toISOString() }
                : item,
            ),
          );
          void fetch(`/api/outputs/${encodeURIComponent(id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: nextDraft.title.trim(),
              body: nextDraft.body.trim(),
              hashtags: nextDraft.hashtags,
            }),
          });
        }
        return next;
      });
    },
    [scheduleWorkspaceSave],
  );

  // ---------- Outputs ----------
  const saveDraftAsOutput = useCallback(
    async (asNewVersion = true) => {
      const ws = workspaceRef.current;
      const b = brandsRef.current[activeModeRef.current];
      const title = ws.draft.title.trim() || "Untitled draft";
      const body = ws.draft.body.trim();
      if (!body) {
        notify("Write or generate a draft before saving.");
        return null;
      }
      const existing = ws.selectedOutputId ? outputsRef.current.find((o) => o.id === ws.selectedOutputId) : null;
      if (!asNewVersion && existing) {
        try {
          const res = await fetch(`/api/outputs/${encodeURIComponent(existing.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              body,
              hashtags: ws.draft.hashtags,
              format: ws.outputFormat,
              market: ws.market,
              tone: ws.tone,
              audience: ws.audience,
            }),
          });
          if (!res.ok) throw new Error("Failed");
          const { output } = (await res.json()) as { output: OutputArtifact };
          setOutputs((curr) => curr.map((o) => (o.id === output.id ? output : o)));
          notify(`Updated v${output.version}`, { tone: "success" });
          return output;
        } catch {
          notify("Could not update output.", { tone: "error" });
          return null;
        }
      }

      const nextVersion = existing ? existing.version + 1 : 1;
      try {
        const res = await fetch("/api/outputs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeConvIdRef.current,
            title,
            body,
            hashtags: ws.draft.hashtags,
            format: ws.outputFormat,
            market: ws.market,
            tone: ws.tone,
            audience: ws.audience || b.audience,
            brandName: b.name || "Sorsiri",
            brandMode: b.mode,
            status: "draft",
            version: nextVersion,
            parentOutputId: existing?.id ?? null,
            favorite: false,
          }),
        });
        if (!res.ok) throw new Error("Failed");
        const { output } = (await res.json()) as { output: OutputArtifact };
        setOutputs((curr) => [output, ...curr]);
        updateWorkspace({ selectedOutputId: output.id }, true);
        notify(`Saved to Output Library as v${output.version}`, { tone: "success" });
        return output;
      } catch {
        notify("Failed to save artifact.", { tone: "error" });
        return null;
      }
    },
    [notify, updateWorkspace],
  );

  const openOutputInWorkspace = useCallback(
    (output: OutputArtifact) => {
      updateWorkspace(
        {
          outputFormat: output.format,
          platform: FORMAT_META[output.format].platform,
          market: output.market,
          tone: output.tone,
          audience: output.audience || workspaceRef.current.audience,
          draft: { title: output.title, body: output.body, hashtags: [...output.hashtags] },
          status: "ready",
          selectedOutputId: output.id,
          lastUpdatedFields: [],
        },
        true,
      );
    },
    [updateWorkspace],
  );

  const updateOutput = useCallback(
    async (id: string, patch: Partial<OutputArtifact>, toastMsg?: string) => {
      setOutputs((curr) =>
        curr.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: new Date().toISOString() } : o)),
      );
      try {
        const res = await fetch(`/api/outputs/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Failed");
        const { output } = (await res.json()) as { output: OutputArtifact };
        setOutputs((curr) => curr.map((o) => (o.id === id ? output : o)));
        if (workspaceRef.current.selectedOutputId === id && (patch.title !== undefined || patch.body !== undefined || patch.hashtags !== undefined)) {
          updateWorkspace({
            draft: { title: output.title, body: output.body, hashtags: output.hashtags },
          });
        }
        if (toastMsg) notify(toastMsg, { tone: "success" });
      } catch {
        notify("Could not update artifact.", { tone: "error" });
      }
    },
    [notify, updateWorkspace],
  );

  const duplicateOutput = useCallback(
    async (id: string) => {
      const source = outputsRef.current.find((o) => o.id === id);
      if (!source) return null;
      try {
        const res = await fetch("/api/outputs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: source.conversationId,
            title: source.title,
            body: source.body,
            hashtags: source.hashtags,
            format: source.format,
            market: source.market,
            tone: source.tone,
            audience: source.audience,
            brandName: source.brandName,
            brandMode: source.brandMode,
            status: "draft",
            version: source.version + 1,
            parentOutputId: source.id,
            favorite: false,
          }),
        });
        if (!res.ok) throw new Error("Failed");
        const { output } = (await res.json()) as { output: OutputArtifact };
        setOutputs((curr) => [output, ...curr]);
        notify(`Duplicated as v${output.version}`, { tone: "success" });
        return output;
      } catch {
        notify("Could not duplicate artifact.", { tone: "error" });
        return null;
      }
    },
    [notify],
  );

  const deleteOutput = useCallback(
    async (id: string) => {
      const target = outputsRef.current.find((o) => o.id === id);
      if (!target) return;
      setOutputs((curr) => curr.filter((o) => o.id !== id));
      if (workspaceRef.current.selectedOutputId === id) {
        updateWorkspace({ selectedOutputId: null }, true);
      }
      try {
        const res = await fetch(`/api/outputs/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
        notify("Artifact deleted", {
          actionLabel: "Undo",
          action: () => {
            void (async () => {
              const restore = await fetch("/api/outputs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(target),
              });
              if (restore.ok) {
                const { output } = (await restore.json()) as { output: OutputArtifact };
                setOutputs((curr) => [output, ...curr.filter((o) => o.id !== output.id)]);
                notify("Artifact restored");
              }
            })();
          },
        });
      } catch {
        setOutputs((curr) => [target, ...curr]);
        notify("Could not delete artifact.", { tone: "error" });
      }
    },
    [notify, updateWorkspace],
  );

  const clearOutputs = useCallback(async () => {
    const snapshot = [...outputsRef.current];
    if (snapshot.length === 0) return;
    setOutputs([]);
    updateWorkspace({ selectedOutputId: null }, true);
    try {
      const res = await fetch("/api/outputs", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      notify(`Cleared ${snapshot.length} ${snapshot.length === 1 ? "artifact" : "artifacts"}`, {
        actionLabel: "Undo",
        action: () => {
          void (async () => {
            const restored: OutputArtifact[] = [];
            for (const item of snapshot) {
              const r = await fetch("/api/outputs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(item),
              });
              if (r.ok) {
                const { output } = (await r.json()) as { output: OutputArtifact };
                restored.push(output);
              }
            }
            setOutputs(restored);
            notify("Output library restored");
          })();
        },
      });
    } catch {
      setOutputs(snapshot);
      notify("Could not clear output library.", { tone: "error" });
    }
  }, [notify, updateWorkspace]);

  // ---------- Conversations ----------
  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setActivityLabel("");
  }, []);

  const newConversation = useCallback(
    async (opts?: { mode?: BrandMode; workspace?: WorkspaceBrief; title?: string }) => {
      stop();
      const mode = opts?.mode ?? activeModeRef.current;
      const b = brandsRef.current[mode];
      if (!opts?.workspace && activeConvIdRef.current && messagesRef.current.length === 0 && activeTitleRef.current === "New conversation") {
        return activeConvIdRef.current;
      }
      const nextWs = opts?.workspace ?? createBlankWorkspace(b);
      const id = makeId("conv");
      const title = opts?.title ?? "New conversation";
      const nowIso = new Date().toISOString();

      setActiveConversationId(id);
      activeConvIdRef.current = id;
      setActiveTitle(title);
      activeTitleRef.current = title;
      setParentConversationId(null);
      setWorkspace(nextWs);
      workspaceRef.current = nextWs;
      setMessages([]);
      messagesRef.current = [];
      setRuns([]);
      setSelectedRunId(null);
      if (mode !== activeModeRef.current) {
        setActiveMode(mode);
        activeModeRef.current = mode;
      }

      const summary: ConversationSummary = {
        id,
        title,
        preview: "",
        pinned: false,
        brandMode: mode,
        parentConversationId: null,
        messageCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setConversations((curr) => sortConversations([summary, ...curr]));

      try {
        await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, title, brandMode: mode, workspace: nextWs, setActive: true }),
        });
      } catch {
        notify("Could not save new conversation.", { tone: "error" });
      }
      return id;
    },
    [notify, stop],
  );

  const loadConversation = useCallback(
    async (id: string) => {
      if (id === activeConvIdRef.current) return;
      stop();
      try {
        const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`);
        if (!res.ok) throw new Error("Not found");
        const { conversation } = (await res.json()) as { conversation: ConversationDetail };
        setActiveConversationId(conversation.id);
        activeConvIdRef.current = conversation.id;
        setActiveTitle(conversation.title);
        activeTitleRef.current = conversation.title;
        setParentConversationId(conversation.parentConversationId);
        setWorkspace(conversation.workspace);
        workspaceRef.current = conversation.workspace;
        setMessages(conversation.messages);
        messagesRef.current = conversation.messages;
        setRuns(conversation.runs);
        setSelectedRunId(conversation.runs[0]?.id ?? null);
        if (conversation.brandMode !== activeModeRef.current) {
          setActiveMode(conversation.brandMode);
          activeModeRef.current = conversation.brandMode;
        }
        void fetch(`/api/conversations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ setActive: true }),
        });
      } catch {
        notify("Could not open conversation.", { tone: "error" });
      }
    },
    [notify, stop],
  );

  const searchConversations = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch(`/api/conversations?q=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        const data = (await res.json()) as { conversations: ConversationSummary[] };
        setSearchResults(data.conversations);
      }
    } finally {
      setIsSearching(false);
    }
  }, []);

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      setConversations((curr) => curr.map((c) => (c.id === id ? { ...c, title: clean } : c)));
      if (id === activeConvIdRef.current) {
        setActiveTitle(clean);
        activeTitleRef.current = clean;
      }
      try {
        await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: clean }),
        });
      } catch {
        notify("Failed to rename conversation.", { tone: "error" });
      }
    },
    [notify],
  );

  const togglePinConversation = useCallback(
    async (id: string) => {
      const target = conversations.find((c) => c.id === id);
      if (!target) return;
      const nextPinned = !target.pinned;
      setConversations((curr) =>
        sortConversations(curr.map((c) => (c.id === id ? { ...c, pinned: nextPinned } : c))),
      );
      try {
        await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pinned: nextPinned }),
        });
      } catch {
        notify("Failed to update pin.", { tone: "error" });
      }
    },
    [conversations, notify],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      if (id === activeConvIdRef.current) stop();
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      try {
        const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
        const { deleted } = (await res.json()) as { deleted: ConversationDetail };

        if (id === activeConvIdRef.current) {
          if (remaining.length > 0) {
            await loadConversation(remaining[0].id);
          } else {
            setActiveConversationId(null);
            activeConvIdRef.current = null;
            setActiveTitle("New conversation");
            setParentConversationId(null);
            const blank = createBlankWorkspace(brandsRef.current[activeModeRef.current]);
            setWorkspace(blank);
            workspaceRef.current = blank;
            setMessages([]);
            messagesRef.current = [];
            setRuns([]);
            setSelectedRunId(null);
          }
        }

        notify("Conversation deleted", {
          actionLabel: "Undo",
          action: () => {
            void (async () => {
              const r = await fetch("/api/conversations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: deleted.id,
                  title: deleted.title,
                  preview: deleted.preview,
                  pinned: deleted.pinned,
                  brandMode: deleted.brandMode,
                  parentConversationId: deleted.parentConversationId,
                  workspace: deleted.workspace,
                  initialMessages: deleted.messages,
                  setActive: true,
                }),
              });
              if (r.ok) {
                const { conversation } = (await r.json()) as { conversation: ConversationDetail };
                setConversations((curr) => sortConversations([conversation, ...curr.filter((c) => c.id !== conversation.id)]));
                await loadConversation(conversation.id);
                notify("Conversation restored");
              }
            })();
          },
        });
      } catch {
        notify("Could not delete conversation.", { tone: "error" });
      }
    },
    [conversations, loadConversation, notify, stop],
  );

  const clearConversations = useCallback(async () => {
    stop();
    try {
      const res = await fetch("/api/conversations", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      setConversations([]);
      setSearchResults(null);
      setActiveConversationId(null);
      activeConvIdRef.current = null;
      setActiveTitle("New conversation");
      setParentConversationId(null);
      const blank = createBlankWorkspace(brandsRef.current[activeModeRef.current]);
      setWorkspace(blank);
      workspaceRef.current = blank;
      setMessages([]);
      messagesRef.current = [];
      setRuns([]);
      setSelectedRunId(null);
      notify("All conversations cleared");
    } catch {
      notify("Could not clear conversations.", { tone: "error" });
    }
  }, [notify, stop]);

  // ---------- Agent Run (AG-UI SSE) ----------
  const executeRun = useCallback(
    async (
      rawPrompt: string,
      opts?: {
        files?: File[];
        appendUser?: boolean;
        regenerate?: boolean;
        allowSimulatedError?: boolean;
        targetConversationId?: string;
        baseMessages?: Message[];
        baseWorkspace?: WorkspaceBrief;
        baseBrandMode?: BrandMode;
        replaceMessageId?: string;
      },
    ) => {
      const prompt = rawPrompt.trim();
      const files = opts?.files ?? [];
      if (!prompt && files.length === 0) return;

      stop();
      const token = ++runTokenRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      const mode = opts?.baseBrandMode ?? activeModeRef.current;
      const startBrand = structuredClone(brandsRef.current[mode]);
      const startWorkspace = structuredClone(opts?.baseWorkspace ?? workspaceRef.current);

      let convId = opts?.targetConversationId ?? activeConvIdRef.current;
      if (!convId) {
        convId = await newConversation({ mode, workspace: startWorkspace, title: deriveTitle(prompt || files[0]?.name || "New conversation") });
      }

      // Prepare attachments
      const prepared = await Promise.all(files.map((f) => prepareAttachment(f)));
      const attachmentMetas: ChatAttachment[] = prepared.map((p) => p.meta);
      const attachmentParts = prepared.map((p) => p.part);

      const currentHistory = [...(opts?.baseMessages ?? messagesRef.current)].filter(
        (m) => m.id !== opts?.replaceMessageId,
      );
      const shouldAppendUser = opts?.appendUser ?? true;
      const nowIso = new Date().toISOString();
      const userPromptText = prompt || `Please review ${files.map((f) => f.name).join(", ")}.`;
      lastPromptRef.current = userPromptText;

      const nextSeqBase = currentHistory.reduce((max, m) => Math.max(max, m.seq), 0);
      const userMessageId = shouldAppendUser
        ? makeId("msg")
        : ([...currentHistory].reverse().find((m) => m.role === "user")?.id ?? makeId("msg"));

      const userMessage: Message | null = shouldAppendUser
        ? {
            id: userMessageId,
            conversationId: convId,
            role: "user",
            content: userPromptText,
            status: "complete",
            attachments: attachmentMetas,
            artifactId: null,
            runId: null,
            memoryProposal: null,
            feedback: null,
            seq: nextSeqBase + 1,
            createdAt: nowIso,
          }
        : null;

      const runId = makeId("run");
      const assistantMessageId = opts?.replaceMessageId ?? makeId("msg");
      const assistantSeq = nextSeqBase + (userMessage ? 2 : 1);
      let assistantMessage: Message = {
        id: assistantMessageId,
        conversationId: convId,
        role: "assistant",
        content: "",
        status: "streaming",
        attachments: [],
        artifactId: null,
        runId,
        memoryProposal: null,
        feedback: null,
        seq: assistantSeq,
        createdAt: new Date(Date.now() + 1).toISOString(),
      };

      const seededMessages = [...currentHistory, ...(userMessage ? [userMessage] : []), assistantMessage];
      setMessages(seededMessages);
      messagesRef.current = seededMessages;

      // Auto-title on first user message
      let nextTitle = activeTitleRef.current;
      const shouldRetitle = currentHistory.length === 0 && (nextTitle === "New conversation" || !nextTitle);
      if (shouldRetitle) {
        nextTitle = deriveTitle(userPromptText);
        setActiveTitle(nextTitle);
        activeTitleRef.current = nextTitle;
      }

      setConversations((curr) =>
        sortConversations(
          curr.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  title: shouldRetitle ? nextTitle : c.title,
                  preview: userPromptText.slice(0, 140),
                  updatedAt: nowIso,
                }
              : c,
          ),
        ),
      );

      // Persist user message immediately so nothing is lost on reload or error
      if (userMessage) {
        void fetch(`/api/conversations/${encodeURIComponent(convId)}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(userMessage),
        });
      }
      if (shouldRetitle) {
        void fetch(`/api/conversations/${encodeURIComponent(convId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle }),
        });
      }

      const startedAt = performance.now();
      let liveRun: AgentRun = {
        id: runId,
        conversationId: convId,
        prompt: userPromptText,
        status: "running",
        engine: enginePreference === "built-in" ? "built-in" : health.engine,
        model: enginePreference === "built-in" ? "sia-agui-engine-v1" : health.model,
        durationMs: null,
        steps: [],
        toolCalls: [],
        events: [],
        createdAt: nowIso,
      };

      setRuns((curr) => [liveRun, ...curr]);
      setSelectedRunId(runId);
      setIsRunning(true);
      setActivityLabel("Connecting to AG-UI…");

      const pushRun = () => {
        if (runTokenRef.current !== token) return;
        const snap = { ...liveRun, steps: [...liveRun.steps], toolCalls: [...liveRun.toolCalls], events: [...liveRun.events] };
        setRuns((curr) => curr.map((r) => (r.id === runId ? snap : r)));
      };

      const pushAssistant = () => {
        if (runTokenRef.current !== token) return;
        const snap = { ...assistantMessage };
        setMessages((curr) => curr.map((m) => (m.id === assistantMessageId ? snap : m)));
      };

      const addEvent = (type: AgUiEventLog["type"], summary: string, payload?: Record<string, unknown>) => {
        liveRun.events.push({
          id: makeId("ev"),
          type,
          timestamp: new Date().toISOString(),
          summary,
          payload,
        });
      };

      let liveShared: SharedState = buildSharedState(startBrand, startWorkspace);
      let liveWorkspace: WorkspaceBrief = structuredClone(startWorkspace);
      let brandChanged = false;
      let draftChanged = false;
      let workspaceChanged = false;
      const changedWorkspaceFields = new Set<string>();
      const toolArgBuffers = new Map<string, string>();
      let textChunkCount = 0;
      let textEventIndex = -1;
      let sawError = false;

      try {
        for await (const event of streamAgUi({
          threadId: convId,
          runId,
          history: currentHistory,
          prompt: userPromptText,
          promptMessageId: userMessageId,
          attachmentParts,
          brand: startBrand,
          workspace: startWorkspace,
          enginePreference,
          regenerate: opts?.regenerate,
          allowSimulatedError: opts?.allowSimulatedError ?? true,
          signal: controller.signal,
        })) {
          if (runTokenRef.current !== token) return;

          switch (event.type) {
            case "RUN_STARTED": {
              setActivityLabel("Reading shared state…");
              addEvent("RUN_STARTED", `Run ${runId.slice(0, 12)} started`, { threadId: convId, runId });
              pushRun();
              break;
            }
            case "CUSTOM": {
              if (event.name === "ENGINE_META" && event.value) {
                const meta = event.value as CustomEngineMetaPayload;
                liveRun.engine = meta.engine;
                liveRun.model = meta.model;
                pushRun();
              } else if (event.name === "MEMORY_PROPOSAL" && event.value) {
                const { proposal } = event.value as CustomMemoryProposalPayload;
                assistantMessage = { ...assistantMessage, memoryProposal: proposal };
                addEvent(
                  "CUSTOM",
                  `MEMORY_PROPOSAL · ${proposal.label} (${proposal.status})`,
                  { field: proposal.field, status: proposal.status },
                );
                pushAssistant();
                pushRun();
              }
              break;
            }
            case "STATE_SNAPSHOT": {
              const step: RunStep = {
                id: makeId("st"),
                label: "Loaded shared state",
                detail: `${liveShared.brand.name || "Brand"} · ${FORMAT_META[liveShared.workspace.outputFormat].shortLabel} · ${liveShared.workspace.market}`,
                status: "complete",
                event: "STATE_SNAPSHOT",
              };
              liveRun.steps.push(step);
              addEvent("STATE_SNAPSHOT", `Synced SharedState (${liveShared.brand.mode} · ${liveShared.workspace.outputFormat})`, {
                mode: liveShared.brand.mode,
                format: liveShared.workspace.outputFormat,
                market: liveShared.workspace.market,
                tone: liveShared.workspace.tone,
              });
              pushRun();
              break;
            }
            case "STEP_STARTED": {
              const label = event.stepName || "Working";
              setActivityLabel(`${label}…`);
              const detail = event.message || "In progress";
              liveRun.steps.push({
                id: `step-${label}`,
                label,
                detail,
                status: "running",
                event: "STEP_STARTED",
              });
              addEvent("STEP_STARTED", label, { stepName: label, detail });
              pushRun();
              break;
            }
            case "STEP_FINISHED": {
              const label = event.stepName || "Working";
              liveRun.steps = liveRun.steps.map((s) =>
                s.label === label && s.status === "running"
                  ? { ...s, status: "complete", detail: "Completed", event: "STEP_FINISHED" }
                  : s,
              );
              addEvent("STEP_FINISHED", `${label} completed`, { stepName: label });
              pushRun();
              break;
            }
            case "TOOL_CALL_START": {
              const tcId = event.toolCallId ?? makeId("tc");
              const tcName = event.toolCallName ?? "tool";
              const meta = TOOL_CATALOG[tcName] ?? { label: tcName, description: "Agent tool invocation." };
              setActivityLabel(`${meta.label}…`);
              const tc: ToolCall = {
                id: tcId,
                name: tcName,
                label: meta.label,
                description: meta.description,
                status: "running",
                input: {},
                eventType: "TOOL_CALL_START",
              };
              liveRun.toolCalls.push(tc);
              toolArgBuffers.set(tcId, "");
              if (tcName === "update_draft") {
                setWorkspace((curr) => ({ ...curr, status: "generating" }));
              }
              addEvent("TOOL_CALL_START", tcName, { toolCallId: tcId, toolCallName: tcName });
              pushRun();
              break;
            }
            case "TOOL_CALL_ARGS": {
              const tcId = event.toolCallId ?? "";
              const chunk = typeof event.delta === "string" ? event.delta : "";
              const combined = (toolArgBuffers.get(tcId) ?? "") + chunk;
              toolArgBuffers.set(tcId, combined);
              try {
                const parsedArgs = JSON.parse(combined) as Record<string, unknown>;
                liveRun.toolCalls = liveRun.toolCalls.map((t) =>
                  t.id === tcId ? { ...t, input: parsedArgs, eventType: "TOOL_CALL_ARGS" } : t,
                );
                pushRun();
              } catch {
                // wait for full JSON
              }
              break;
            }
            case "TOOL_CALL_END": {
              const tcId = event.toolCallId ?? "";
              liveRun.toolCalls = liveRun.toolCalls.map((t) =>
                t.id === tcId ? { ...t, status: "complete", eventType: "TOOL_CALL_END" } : t,
              );
              pushRun();
              break;
            }
            case "TOOL_CALL_RESULT": {
              const tcId = event.toolCallId ?? "";
              let parsedOut: Record<string, unknown> = {};
              if (typeof event.content === "string") {
                try {
                  parsedOut = JSON.parse(event.content) as Record<string, unknown>;
                } catch {
                  parsedOut = { result: event.content };
                }
              }
              let matchedName = "tool";
              let failed = false;
              liveRun.toolCalls = liveRun.toolCalls.map((t) => {
                if (t.id === tcId) {
                  matchedName = t.name;
                  failed = typeof parsedOut.error === "string";
                  return {
                    ...t,
                    status: failed ? "error" : "complete",
                    output: parsedOut,
                    eventType: "TOOL_CALL_RESULT",
                  };
                }
                return t;
              });
              addEvent("TOOL_CALL_RESULT", `${matchedName} ${failed ? "failed" : "completed"}`, parsedOut);
              pushRun();
              break;
            }
            case "STATE_DELTA": {
              if (!Array.isArray(event.delta)) break;
              const ops = event.delta as JsonPatchOp[];
              liveShared = applyJsonPatch(liveShared, ops);
              for (const op of ops) {
                if (op.path.startsWith("/brand/")) brandChanged = true;
                if (op.path.startsWith("/workspace/")) {
                  workspaceChanged = true;
                  const field = op.path.split("/")[2];
                  if (field) changedWorkspaceFields.add(field);
                  if (op.path === "/workspace/draft") draftChanged = true;
                }
              }
              if (brandChanged) {
                const updatedBrand = { ...liveShared.brand };
                setBrands((curr) => ({ ...curr, [updatedBrand.mode]: updatedBrand }));
              }
              if (workspaceChanged) {
                liveWorkspace = {
                  ...liveWorkspace,
                  topic: liveShared.workspace.topic,
                  audience: liveShared.workspace.audience,
                  tone: liveShared.workspace.tone,
                  platform: liveShared.workspace.platform,
                  outputFormat: liveShared.workspace.outputFormat,
                  market: liveShared.workspace.market,
                  draft: liveShared.workspace.draft ?? liveWorkspace.draft,
                  status: draftChanged ? "ready" : liveWorkspace.status,
                  draftUpdatedBy: draftChanged ? "sia" : liveWorkspace.draftUpdatedBy,
                  lastUpdatedFields: Array.from(changedWorkspaceFields),
                };
                setWorkspace(liveWorkspace);
                workspaceRef.current = liveWorkspace;
              }
              addEvent(
                "STATE_DELTA",
                ops.map((o) => `${o.op} ${o.path}`).join(", "),
                { delta: ops },
              );
              pushRun();
              break;
            }
            case "TEXT_MESSAGE_START": {
              setActivityLabel("Writing response…");
              break;
            }
            case "TEXT_MESSAGE_CONTENT": {
              const chunk = typeof event.delta === "string" ? event.delta : "";
              assistantMessage = { ...assistantMessage, content: assistantMessage.content + chunk };
              textChunkCount++;
              const summary = `Streamed response (${textChunkCount} chunks · ${assistantMessage.content.length} chars)`;
              if (textEventIndex === -1) {
                textEventIndex = liveRun.events.length;
                addEvent("TEXT_MESSAGE_CONTENT", summary, { chunks: textChunkCount });
              } else {
                liveRun.events[textEventIndex] = {
                  ...liveRun.events[textEventIndex],
                  summary,
                  payload: { chunks: textChunkCount, chars: assistantMessage.content.length },
                };
              }
              pushAssistant();
              break;
            }
            case "TEXT_MESSAGE_END": {
              pushRun();
              break;
            }
            case "RUN_ERROR": {
              sawError = true;
              const errMsg = event.message || "The agent run encountered an error.";
              assistantMessage = {
                ...assistantMessage,
                content: errMsg,
                status: "error",
              };
              liveRun.status = "error";
              liveRun.durationMs = Math.round(performance.now() - startedAt);
              liveRun.steps = liveRun.steps.map((s) =>
                s.status === "running" ? { ...s, status: "error", detail: errMsg } : s,
              );
              addEvent("RUN_ERROR", errMsg, { code: event.code ?? "RUN_ERROR" });
              setWorkspace((curr) => ({ ...curr, status: curr.draft.body ? "ready" : "error" }));
              pushAssistant();
              pushRun();
              break;
            }
            case "RUN_FINISHED": {
              liveRun.status = "complete";
              liveRun.durationMs = Math.round(performance.now() - startedAt);
              addEvent("RUN_FINISHED", `Completed in ${liveRun.durationMs} ms`, {
                durationMs: liveRun.durationMs,
              });
              pushRun();
              break;
            }
          }
        }

        if (runTokenRef.current !== token) return;

        if (!sawError) {
          if (liveRun.status === "running") {
            liveRun.status = "complete";
            liveRun.durationMs = Math.round(performance.now() - startedAt);
          }
          assistantMessage = {
            ...assistantMessage,
            status: "complete",
            content: assistantMessage.content.trim() || "Done.",
          };

          // Persist brand update if SIA patched /brand/*
          if (brandChanged) {
            const b = liveShared.brand;
            void fetch("/api/brand", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mode: b.mode,
                patch: {
                  name: b.name,
                  role: b.role,
                  description: b.description,
                  positioning: b.positioning,
                  audience: b.audience,
                  voice: b.voice,
                  personality: b.personality,
                  products: b.products,
                  offers: b.offers,
                  markets: b.markets,
                  wordsUse: b.wordsUse,
                  wordsAvoid: b.wordsAvoid,
                  stories: b.stories,
                  proofPoints: b.proofPoints,
                  updatedBy: "sia",
                  lastUpdatedFields: b.lastUpdatedFields,
                },
              }),
            });
          }

          // Persist new versioned artifact when SIA called update_draft
          if (draftChanged && liveWorkspace.draft.title.trim() && liveWorkspace.draft.body.trim()) {
            const prevSelected = startWorkspace.selectedOutputId
              ? outputsRef.current.find((o) => o.id === startWorkspace.selectedOutputId)
              : null;
            const sameThreadOutputs = outputsRef.current.filter((o) => o.conversationId === convId);
            const maxVer = sameThreadOutputs.reduce((m, o) => Math.max(m, o.version), 0);
            const nextVersion = prevSelected && prevSelected.conversationId === convId ? maxVer + 1 : 1;

            try {
              const outRes = await fetch("/api/outputs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  conversationId: convId,
                  title: liveWorkspace.draft.title.trim(),
                  body: liveWorkspace.draft.body.trim(),
                  hashtags: liveWorkspace.draft.hashtags,
                  format: liveWorkspace.outputFormat,
                  market: liveWorkspace.market,
                  tone: liveWorkspace.tone,
                  audience: liveWorkspace.audience || liveShared.brand.audience,
                  brandName: liveShared.brand.name || "Sorsiri",
                  brandMode: liveShared.brand.mode,
                  status: "draft",
                  version: nextVersion,
                  parentOutputId: prevSelected && prevSelected.conversationId === convId ? prevSelected.id : null,
                  sourceRunId: runId,
                  favorite: false,
                }),
              });
              if (outRes.ok) {
                const { output } = (await outRes.json()) as { output: OutputArtifact };
                setOutputs((curr) => [output, ...curr]);
                liveWorkspace = { ...liveWorkspace, selectedOutputId: output.id, status: "ready" };
                setWorkspace(liveWorkspace);
                workspaceRef.current = liveWorkspace;
                assistantMessage = { ...assistantMessage, artifactId: output.id };
              }
            } catch {
              // keep draft in workspace even if output creation fails
            }
          }

          if (workspaceChanged || draftChanged) {
            void persistWorkspace(convId, liveWorkspace, {
              preview: assistantMessage.content.replace(/[*_`#>\n]+/g, " ").trim().slice(0, 140),
            });
          }

          pushAssistant();
          pushRun();
        }
      } catch (err) {
        if (controller.signal.aborted) {
          assistantMessage = {
            ...assistantMessage,
            status: "stopped",
            content: assistantMessage.content.trim() || "Generation stopped.",
          };
          liveRun.status = "stopped";
          liveRun.durationMs = Math.round(performance.now() - startedAt);
          liveRun.steps = liveRun.steps.map((s) =>
            s.status === "running" ? { ...s, status: "pending", detail: "Stopped by user" } : s,
          );
          setWorkspace((curr) => ({ ...curr, status: curr.draft.body ? "ready" : "idle" }));
          setMessages((curr) => curr.map((m) => (m.id === assistantMessageId ? { ...assistantMessage } : m)));
          setRuns((curr) => curr.map((r) => (r.id === runId ? { ...liveRun } : r)));
        } else {
          const detail = err instanceof Error ? err.message : "Failed to reach the AG-UI endpoint.";
          assistantMessage = { ...assistantMessage, status: "error", content: detail };
          liveRun.status = "error";
          liveRun.durationMs = Math.round(performance.now() - startedAt);
          addEvent("RUN_ERROR", detail);
          setWorkspace((curr) => ({ ...curr, status: curr.draft.body ? "ready" : "error" }));
          pushAssistant();
          pushRun();
        }
      } finally {
        if (runTokenRef.current === token) {
          setIsRunning(false);
          setActivityLabel("");
          abortRef.current = null;
        }
        // Persist assistant message & run trace to PostgreSQL
        void fetch(`/api/conversations/${encodeURIComponent(convId)}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(assistantMessage),
        });
        void fetch(`/api/conversations/${encodeURIComponent(convId)}/runs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(liveRun),
        });
      }
    },
    [enginePreference, health.engine, health.model, newConversation, persistWorkspace, stop],
  );

  const sendMessage = useCallback(
    (text: string, files?: File[]) => {
      void executeRun(text, { files, appendUser: true });
    },
    [executeRun],
  );

  const regenerate = useCallback(() => {
    const list = messagesRef.current;
    const lastUser = [...list].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const lastMsg = list[list.length - 1];
    void executeRun(lastUser.content, {
      appendUser: false,
      regenerate: true,
      allowSimulatedError: false,
      replaceMessageId: lastMsg?.role === "assistant" ? lastMsg.id : undefined,
    });
  }, [executeRun]);

  const retry = useCallback(() => {
    const list = messagesRef.current;
    const lastUser = [...list].reverse().find((m) => m.role === "user");
    const prompt = lastUser?.content || lastPromptRef.current;
    if (!prompt) return;
    const lastMsg = list[list.length - 1];
    void executeRun(prompt, {
      appendUser: false,
      regenerate: false,
      allowSimulatedError: false,
      replaceMessageId: lastMsg?.role === "assistant" ? lastMsg.id : undefined,
    });
  }, [executeRun]);

  const editAndBranch = useCallback(
    async (messageId: string, nextText: string) => {
      const clean = nextText.trim();
      if (!clean) return;
      const list = messagesRef.current;
      const idx = list.findIndex((m) => m.id === messageId);
      if (idx === -1) return;

      const prefix = list.slice(0, idx).map((m, i) => ({
        ...m,
        id: makeId("msg"),
        seq: i + 1,
      }));
      const parentId = activeConvIdRef.current;
      const branchId = makeId("conv");
      const branchTitle = `${activeTitleRef.current.replace(/\s*\(branch\)$/i, "").slice(0, 36)} (branch)`;
      const ws = structuredClone(workspaceRef.current);
      const mode = activeModeRef.current;

      try {
        const res = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: branchId,
            title: branchTitle,
            preview: clean.slice(0, 140),
            brandMode: mode,
            parentConversationId: parentId,
            workspace: ws,
            initialMessages: prefix,
            setActive: true,
          }),
        });
        if (!res.ok) throw new Error("Branch failed");
        const { conversation } = (await res.json()) as { conversation: ConversationDetail };
        setConversations((curr) => sortConversations([conversation, ...curr]));
        setActiveConversationId(branchId);
        activeConvIdRef.current = branchId;
        setActiveTitle(branchTitle);
        activeTitleRef.current = branchTitle;
        setParentConversationId(parentId);
        setRuns([]);
        setSelectedRunId(null);
        notify("Created a new branch—original thread preserved");
        await executeRun(clean, {
          appendUser: true,
          targetConversationId: branchId,
          baseMessages: conversation.messages,
          baseWorkspace: ws,
          baseBrandMode: mode,
        });
      } catch {
        notify("Could not branch conversation.", { tone: "error" });
      }
    },
    [executeRun, notify],
  );

  const setMessageFeedback = useCallback(async (messageId: string, value: "up" | "down") => {
    const convId = activeConvIdRef.current;
    if (!convId) return;
    const current = messagesRef.current.find((m) => m.id === messageId);
    const next = current?.feedback === value ? null : value;
    setMessages((curr) => curr.map((m) => (m.id === messageId ? { ...m, feedback: next } : m)));
    await fetch(`/api/conversations/${encodeURIComponent(convId)}/messages/${encodeURIComponent(messageId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedback: next }),
    }).catch(() => {});
  }, []);

  const resolveMemoryProposal = useCallback(
    async (messageId: string, action: "approve" | "reject" | "revert") => {
      const convId = activeConvIdRef.current;
      const msg = messagesRef.current.find((m) => m.id === messageId);
      const proposal = msg?.memoryProposal;
      if (!convId || !proposal) return;

      let nextStatus: MemoryChangeRecord["status"] = proposal.status;
      if (action === "approve") {
        nextStatus = "applied";
        await updateBrand(
          {
            [proposal.field]: proposal.nextValue,
            updatedBy: "sia",
            lastUpdatedFields: [proposal.field],
          } as Partial<BrandMemory>,
          proposal.mode,
          true,
        );
        notify(`Approved ${proposal.label.toLowerCase()} update`, { tone: "success" });
      } else if (action === "reject") {
        nextStatus = "rejected";
        notify(`Dismissed ${proposal.label.toLowerCase()} proposal`);
      } else if (action === "revert") {
        nextStatus = "reverted";
        await updateBrand(
          {
            [proposal.field]: proposal.previousValue,
            updatedBy: "user",
            lastUpdatedFields: [],
          } as Partial<BrandMemory>,
          proposal.mode,
          true,
        );
        notify(`Reverted ${proposal.label.toLowerCase()}`);
      }

      const updatedProposal: MemoryChangeRecord = { ...proposal, status: nextStatus };
      setMessages((curr) =>
        curr.map((m) => (m.id === messageId ? { ...m, memoryProposal: updatedProposal } : m)),
      );
      await fetch(`/api/conversations/${encodeURIComponent(convId)}/messages/${encodeURIComponent(messageId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memoryProposal: updatedProposal }),
      }).catch(() => {});
    },
    [notify, updateBrand],
  );

  const applyTemplate = useCallback(
    async (templateId: WorkflowTemplate["id"], runImmediately = false) => {
      const tpl = WORKFLOW_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return;
      if (tpl.mode !== activeModeRef.current) {
        await switchBrandMode(tpl.mode);
      }
      const nextWs: WorkspaceBrief = {
        ...tpl.workspace,
        draft: runImmediately ? { title: "", body: "", hashtags: [] } : structuredClone(tpl.workspace.draft),
        status: runImmediately ? "idle" : "ready",
        selectedOutputId: null,
        draftUpdatedBy: "user",
        lastUpdatedFields: [],
      };
      const convId = await newConversation({
        mode: tpl.mode,
        workspace: nextWs,
        title: tpl.name,
      });
      if (runImmediately) {
        await executeRun(tpl.prompt, {
          appendUser: true,
          targetConversationId: convId,
          baseMessages: [],
          baseWorkspace: nextWs,
          baseBrandMode: tpl.mode,
        });
      } else {
        notify(`Loaded “${tpl.name}” template`);
      }
    },
    [executeRun, newConversation, notify, switchBrandMode],
  );

  const resetWorkspace = useCallback(async () => {
    stop();
    try {
      const res = await fetch("/api/workspace/reset", { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      const boot = await fetch("/api/bootstrap");
      if (boot.ok) {
        const data = (await boot.json()) as BootstrapPayload;
        applyBootstrap(data);
        setSearchResults(null);
        notify("Workspace restored to seeded Sorsiri state", { tone: "success" });
      }
    } catch {
      notify("Could not reset workspace.", { tone: "error" });
    }
  }, [applyBootstrap, notify, stop]);

  return {
    loading,
    brands,
    brand,
    activeMode,
    conversations,
    searchResults,
    isSearching,
    activeConversationId,
    activeTitle,
    parentConversationId,
    workspace,
    messages,
    runs,
    currentRun,
    selectedRunId,
    setSelectedRunId,
    outputs,
    selectedOutput,
    health,
    enginePreference,
    setEnginePreference,
    isRunning,
    activityLabel,
    syncState,
    toasts,
    notify,
    dismissToast,
    refreshHealth,
    switchBrandMode,
    updateBrand,
    resetBrand,
    updateWorkspace,
    updateDraft,
    saveDraftAsOutput,
    openOutputInWorkspace,
    updateOutput,
    duplicateOutput,
    deleteOutput,
    clearOutputs,
    newConversation,
    loadConversation,
    searchConversations,
    renameConversation,
    togglePinConversation,
    deleteConversation,
    clearConversations,
    sendMessage,
    regenerate,
    retry,
    stop,
    editAndBranch,
    setMessageFeedback,
    resolveMemoryProposal,
    applyTemplate,
    resetWorkspace,
  };
}

export type WorkspaceController = ReturnType<typeof useWorkspace>;

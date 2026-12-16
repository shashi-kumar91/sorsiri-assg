"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Brain,
  Check,
  GitBranch,
  Layers,
  LayoutTemplate,
  PanelLeftClose,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import type { ConversationSummary } from "@/lib/types";
import { cn, formatRelativeDate } from "@/lib/utils";
import { SiaMark } from "./SiaMark";

interface SidebarProps {
  controller: WorkspaceController;
  onCollapse: () => void;
  onOpenBrand: () => void;
  onOpenOutputs: () => void;
  onOpenTemplates: () => void;
  onOpenCommand: () => void;
  onOpenSettings: () => void;
  onSelectConversation?: () => void;
}

function ConversationRow({
  item,
  active,
  onSelect,
  onRename,
  onTogglePin,
  onDelete,
}: {
  item: ConversationSummary;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onTogglePin: () => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.title);

  const commit = () => {
    const clean = draft.trim();
    if (clean && clean !== item.title) onRename(clean);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1 rounded-lg bg-white px-2 py-1.5 ring-1 ring-[#1B3B32]/30">
        <input
          type="text"
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(item.title);
              setEditing(false);
            }
          }}
          onBlur={commit}
          aria-label="Rename conversation"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-[#18181B] outline-none"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={commit}
          aria-label="Confirm rename"
          className="rounded p-0.5 text-[#1B3B32] hover:bg-[#EEF3F1]"
        >
          <Check className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex items-center rounded-lg transition-colors",
        active ? "bg-[#E7E5DD] text-[#18181B]" : "text-[#3F3F46] hover:bg-[#ECEAE4]/80 hover:text-[#18181B]",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left"
      >
        {item.parentConversationId && (
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#71717A]" strokeWidth={1.6} />
        )}
        <span className={cn("truncate text-[13px] leading-snug", active ? "font-medium" : "font-normal")}>
          {item.title}
        </span>
      </button>

      <div className="hidden shrink-0 items-center gap-0.5 pr-1.5 group-focus-within:flex group-hover:flex">
        <button
          type="button"
          onClick={onTogglePin}
          aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
          title={item.pinned ? "Unpin" : "Pin"}
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-black/[0.06]",
            item.pinned ? "text-[#1B3B32]" : "text-[#71717A] hover:text-[#18181B]",
          )}
        >
          <Pin className="h-3 w-3" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(item.title);
            setEditing(true);
          }}
          aria-label={`Rename ${item.title}`}
          title="Rename"
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition hover:bg-black/[0.06] hover:text-[#18181B]"
        >
          <Pencil className="h-3 w-3" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${item.title}`}
          title="Delete"
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#FEE2E2] hover:text-[#991B1B]"
        >
          <Trash2 className="h-3 w-3" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  controller,
  onCollapse,
  onOpenBrand,
  onOpenOutputs,
  onOpenTemplates,
  onOpenCommand,
  onOpenSettings,
  onSelectConversation,
}: SidebarProps) {
  const [query, setQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const { searchConversations } = controller;
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void searchConversations(query);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, searchConversations]);

  const list = controller.searchResults ?? controller.conversations;
  const pinned = list.filter((c) => c.pinned);
  const recent = list.filter((c) => !c.pinned);
  const hasSiaBrandUpdate =
    controller.brand.updatedBy === "sia" && controller.brand.lastUpdatedFields.length > 0;

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-[#E6E4DE] bg-[#F5F4F0] text-[#18181B]">
      {/* Brand header */}
      <div className="flex h-[52px] shrink-0 items-center justify-between px-3.5">
        <div className="flex items-center gap-2.5">
          <SiaMark size="md" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#18181B]">SIA</span>
            <span className="text-[12px] text-[#71717A]">by Sorsiri</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#E7E5DD] hover:text-[#18181B]"
        >
          <PanelLeftClose className="h-4 w-4" strokeWidth={1.65} />
        </button>
      </div>

      {/* Primary actions */}
      <div className="flex items-center gap-1.5 px-3 pb-2.5 pt-1">
        <button
          type="button"
          onClick={() => {
            void controller.newConversation();
            onSelectConversation?.();
          }}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1B3B32] px-3 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(27,59,50,0.2)] transition hover:bg-[#244D41]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.85} />
          New chat
        </button>
        <button
          type="button"
          onClick={onOpenCommand}
          aria-label="Open command palette"
          title="Quick actions (⌘K)"
          className="flex h-9 items-center gap-1 rounded-lg border border-[#DFDDD5] bg-white px-2.5 text-[12px] text-[#52525B] transition hover:border-[#CBC8BE] hover:text-[#18181B]"
        >
          <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
          <kbd className="hidden font-mono text-[10.5px] text-[#71717A] sm:inline">⌘K</kbd>
        </button>
      </div>

      {/* Workspace navigation */}
      <nav className="space-y-0.5 px-2.5 pb-3" aria-label="Workspace">
        <button
          type="button"
          onClick={onOpenBrand}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#ECEAE4] hover:text-[#18181B]"
        >
          <span className="flex items-center gap-2.5">
            <Brain className="h-4 w-4 text-[#52525B]" strokeWidth={1.65} />
            Brand memory
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DFDDD5] bg-white/80 px-1.5 py-0.5 text-[11px] font-medium text-[#52525B]">
            {hasSiaBrandUpdate && <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" title="Updated by SIA" />}
            {controller.activeMode === "presence" ? "Presence" : "Global"}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenOutputs}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#ECEAE4] hover:text-[#18181B]"
        >
          <span className="flex items-center gap-2.5">
            <Layers className="h-4 w-4 text-[#52525B]" strokeWidth={1.65} />
            Output library
          </span>
          <span className="font-mono text-[11.5px] tabular-nums text-[#71717A]">{controller.outputs.length}</span>
        </button>

        <button
          type="button"
          onClick={onOpenTemplates}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#ECEAE4] hover:text-[#18181B]"
        >
          <LayoutTemplate className="h-4 w-4 text-[#52525B]" strokeWidth={1.65} />
          Templates
        </button>

        <Link
          href="/architecture"
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#ECEAE4] hover:text-[#18181B]"
        >
          <BookOpen className="h-4 w-4 text-[#52525B]" strokeWidth={1.65} />
          Architecture notes
        </Link>
      </nav>

      <div className="mx-3 border-t border-[#E6E4DE]" />

      {/* Conversations list */}
      <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
        <span className="text-[11.5px] font-medium text-[#71717A]">Conversations</span>
        <button
          type="button"
          onClick={() => {
            if (showSearch) {
              setQuery("");
              setShowSearch(false);
            } else {
              setShowSearch(true);
            }
          }}
          aria-label={showSearch ? "Close conversation search" : "Search conversations"}
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#71717A] transition hover:bg-[#E7E5DD] hover:text-[#18181B]"
        >
          {showSearch ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
        </button>
      </div>

      {showSearch && (
        <div className="px-3 pb-2">
          <input
            type="search"
            value={query}
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles & messages…"
            aria-label="Search conversations"
            className="h-8 w-full rounded-lg border border-[#DDDAD2] bg-white px-2.5 text-[12.5px] text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#1B3B32]/50 focus:outline-none"
          />
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 pb-3">
        {controller.isSearching ? (
          <p className="px-2.5 py-3 text-[12.5px] text-[#71717A]">Searching…</p>
        ) : list.length === 0 ? (
          <p className="px-2.5 py-4 text-[12.5px] leading-relaxed text-[#71717A]">
            {query.trim() ? "No matching conversations." : "No conversations yet. Start a new chat above."}
          </p>
        ) : (
          <>
            {pinned.length > 0 && (
              <div>
                <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]">
                  Pinned
                </p>
                <div className="space-y-0.5">
                  {pinned.map((item) => (
                    <ConversationRow
                      key={item.id}
                      item={item}
                      active={item.id === controller.activeConversationId}
                      onSelect={() => {
                        void controller.loadConversation(item.id);
                        onSelectConversation?.();
                      }}
                      onRename={(title) => void controller.renameConversation(item.id, title)}
                      onTogglePin={() => void controller.togglePinConversation(item.id)}
                      onDelete={() => void controller.deleteConversation(item.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {recent.length > 0 && (
              <div>
                {pinned.length > 0 && (
                  <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]">
                    Recent
                  </p>
                )}
                <div className="space-y-0.5">
                  {recent.map((item) => (
                    <ConversationRow
                      key={item.id}
                      item={item}
                      active={item.id === controller.activeConversationId}
                      onSelect={() => {
                        void controller.loadConversation(item.id);
                        onSelectConversation?.();
                      }}
                      onRename={(title) => void controller.renameConversation(item.id, title)}
                      onTogglePin={() => void controller.togglePinConversation(item.id)}
                      onDelete={() => void controller.deleteConversation(item.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer: Mode switch + Profile */}
      <div className="shrink-0 space-y-2.5 border-t border-[#E6E4DE] p-3">
        <div
          className="grid grid-cols-2 rounded-lg border border-[#E2E0D8] bg-[#ECEAE4] p-0.5 text-[12px]"
          role="group"
          aria-label="Brand operating mode"
        >
          {(["global", "presence"] as const).map((mode) => {
            const active = controller.activeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={active}
                onClick={() => void controller.switchBrandMode(mode)}
                className={cn(
                  "rounded-md py-1 font-medium transition",
                  active
                    ? "bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#52525B] hover:text-[#18181B]",
                )}
              >
                {mode === "global" ? "Global OS" : "Presence OS"}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DCE3DF] text-[11px] font-semibold text-[#1B3B32]">
              SK
            </div>
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium leading-tight text-[#18181B]">Shashi Kumar</p>
              <p className="truncate text-[11px] text-[#71717A]">
                {controller.brand.name} · {formatRelativeDate(controller.brand.updatedAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Workspace and engine settings"
            title="Engine & workspace settings"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#E7E5DD] hover:text-[#18181B]"
          >
            <Settings2 className="h-4 w-4" strokeWidth={1.65} />
          </button>
        </div>
      </div>
    </aside>
  );
}

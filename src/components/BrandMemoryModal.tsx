"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, RotateCcw, X } from "lucide-react";
import type { WorkspaceController } from "@/hooks/useWorkspace";
import { getDefaultBrand, MARKET_LIST, TONE_LIST } from "@/lib/defaults";
import type { BrandMemory, BrandMode, Market, Tone } from "@/lib/types";
import { cn, computeBrandCompleteness, formatRelativeDate } from "@/lib/utils";
import { ModalShell } from "./SiaMark";

function TagEditor({
  label,
  hint,
  tags,
  tone,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  tags: string[];
  tone: "positive" | "negative";
  placeholder: string;
  onChange: (next: string[]) => void;
}) {
  const [value, setValue] = useState("");

  const add = () => {
    const clean = value.trim();
    if (!clean) return;
    if (!tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      onChange([...tags, clean]);
    }
    setValue("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    }
  };

  return (
    <div>
      <label className="block text-[13px] font-medium text-[#18181B]">{label}</label>
      <p className="mt-0.5 text-[12px] text-[#71717A]">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg py-1 pl-2.5 pr-1.5 text-[12.5px] font-medium",
              tone === "positive"
                ? "bg-[#EEF3F1] text-[#1B3B32]"
                : "bg-[#FEF2F2] text-[#991B1B]",
            )}
          >
            {tag}
            <button
              type="button"
              onClick={() => onChange(tags.filter((t) => t !== tag))}
              aria-label={`Remove ${tag}`}
              className="rounded p-0.5 opacity-70 transition hover:bg-black/10 hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="h-9 flex-1 rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 text-[13px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#E2E0D8] bg-white px-3 text-[12.5px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE]"
        >
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </div>
    </div>
  );
}

export function BrandMemoryModal({
  open,
  onClose,
  controller,
}: {
  open: boolean;
  onClose: () => void;
  controller: WorkspaceController;
}) {
  const [mode, setMode] = useState<BrandMode>(controller.activeMode);
  const [tab, setTab] = useState<"identity" | "voice" | "market">("identity");
  const [draft, setDraft] = useState<BrandMemory>(() => structuredClone(controller.brands[controller.activeMode]));
  const [dirty, setDirty] = useState(false);

  const handleModeSwitch = (next: BrandMode) => {
    setMode(next);
    setDraft(structuredClone(controller.brands[next]));
    setDirty(false);
    void controller.switchBrandMode(next);
  };

  const patch = <K extends keyof BrandMemory>(key: K, value: BrandMemory[K]) => {
    setDraft((curr) => ({ ...curr, [key]: value }));
    setDirty(true);
  };

  const toggleMarket = (market: Market) => {
    const exists = draft.markets.includes(market);
    patch("markets", exists ? draft.markets.filter((m) => m !== market) : [...draft.markets, market]);
  };

  const handleSave = async () => {
    await controller.updateBrand(
      {
        name: draft.name,
        role: draft.role,
        description: draft.description,
        positioning: draft.positioning,
        audience: draft.audience,
        voice: draft.voice,
        personality: draft.personality,
        products: draft.products,
        offers: draft.offers,
        markets: draft.markets,
        wordsUse: draft.wordsUse,
        wordsAvoid: draft.wordsAvoid,
        stories: draft.stories,
        proofPoints: draft.proofPoints,
        updatedBy: "user",
        lastUpdatedFields: [],
      },
      mode,
    );
    setDirty(false);
    onClose();
  };

  const completeness = computeBrandCompleteness(draft);
  const siaFields = new Set(draft.updatedBy === "sia" ? draft.lastUpdatedFields : []);

  const inputCls =
    "mt-1.5 w-full rounded-lg border border-[#E2E0D8] bg-[#FAF9F6] px-3 py-2 text-[13.5px] text-[#18181B] focus:border-[#1B3B32]/45 focus:bg-white focus:outline-none";

  const fieldLabel = (text: string, key: string) => (
    <span className="flex items-center justify-between text-[13px] font-medium text-[#18181B]">
      <span>{text}</span>
      {siaFields.has(key) && (
        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#92400E]">
          Updated by SIA
        </span>
      )}
    </span>
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Brand memory"
      description="Shared source of truth read by SIA on every run. Core identity changes requested in chat require your approval."
      maxWidthClass="max-w-3xl"
      bodyClassName="flex flex-col overflow-hidden"
      headerExtra={
        <div className="hidden rounded-lg border border-[#E4E2DC] bg-[#F4F3EF] p-0.5 text-[12px] sm:inline-flex">
          {(["global", "presence"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeSwitch(m)}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition",
                mode === m ? "bg-white text-[#18181B] shadow-2xs" : "text-[#52525B] hover:text-[#18181B]",
              )}
            >
              {m === "global" ? "Global OS" : "Presence OS"}
            </button>
          ))}
        </div>
      }
    >
      {/* Sub-navigation + completeness */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE8E2] bg-[#FAF9F6] px-6 py-2.5">
        <div className="flex items-center gap-1" role="tablist">
          {(
            [
              { id: "identity", label: "Identity & story" },
              { id: "voice", label: "Voice & vocabulary" },
              { id: "market", label: "Audience & markets" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[13px] font-medium transition",
                tab === t.id
                  ? "bg-white text-[#18181B] shadow-2xs ring-1 ring-[#E4E2DC]"
                  : "text-[#52525B] hover:text-[#18181B]",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5 text-[12px] text-[#71717A]">
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#E4E2DC]">
            <div className="h-full rounded-full bg-[#1B3B32]" style={{ width: `${completeness.percent}%` }} />
          </div>
          <span className="tabular-nums">{completeness.percent}%</span>
        </div>
      </div>

      {/* Scrollable form */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {tab === "identity" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                {fieldLabel(mode === "presence" ? "Full name" : "Brand name", "name")}
                <input
                  type="text"
                  data-autofocus
                  value={draft.name}
                  onChange={(e) => patch("name", e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                {fieldLabel(mode === "presence" ? "Role / title" : "Category", "role")}
                <input
                  type="text"
                  value={draft.role}
                  onChange={(e) => patch("role", e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>
            <label className="block">
              {fieldLabel("Positioning statement", "positioning")}
              <textarea
                rows={2}
                value={draft.positioning}
                onChange={(e) => patch("positioning", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block">
              {fieldLabel("Description", "description")}
              <textarea
                rows={2}
                value={draft.description}
                onChange={(e) => patch("description", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block">
              {fieldLabel("Origin story", "stories")}
              <textarea
                rows={3}
                value={draft.stories}
                onChange={(e) => patch("stories", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block">
              {fieldLabel("Proof points", "proofPoints")}
              <textarea
                rows={2}
                value={draft.proofPoints}
                onChange={(e) => patch("proofPoints", e.target.value)}
                className={inputCls}
              />
            </label>
          </>
        )}

        {tab === "voice" && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                {fieldLabel("Brand voice", "voice")}
                <input
                  type="text"
                  value={draft.voice}
                  onChange={(e) => patch("voice", e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                {fieldLabel("Default tone", "personality")}
                <select
                  value={draft.personality}
                  onChange={(e) => patch("personality", e.target.value as Tone)}
                  className={inputCls}
                >
                  {TONE_LIST.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <TagEditor
              label="Words & phrases to use"
              hint="SIA naturally weaves these into drafts and highlights matches in the voice check."
              tags={draft.wordsUse}
              tone="positive"
              placeholder="Add a preferred term and press Enter…"
              onChange={(next) => patch("wordsUse", next)}
            />
            <TagEditor
              label="Words & phrases to avoid"
              hint="Flagged automatically by the live brand-voice guardrail if they appear in any draft."
              tags={draft.wordsAvoid}
              tone="negative"
              placeholder="Add a phrase to avoid and press Enter…"
              onChange={(next) => patch("wordsAvoid", next)}
            />
          </>
        )}

        {tab === "market" && (
          <>
            <label className="block">
              {fieldLabel("Target audience", "audience")}
              <input
                type="text"
                value={draft.audience}
                onChange={(e) => patch("audience", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block">
              {fieldLabel("Products & services", "products")}
              <textarea
                rows={2}
                value={draft.products}
                onChange={(e) => patch("products", e.target.value)}
                className={inputCls}
              />
            </label>
            <label className="block">
              {fieldLabel("Active offers & CTA", "offers")}
              <textarea
                rows={2}
                value={draft.offers}
                onChange={(e) => patch("offers", e.target.value)}
                className={inputCls}
              />
            </label>
            <div>
              {fieldLabel("Target markets", "markets")}
              <p className="mt-0.5 text-[12px] text-[#71717A]">
                Select the regions where this brand communicates regularly.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {MARKET_LIST.map((m) => {
                  const selected = draft.markets.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleMarket(m)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-[13px] font-medium transition",
                        selected
                          ? "border-[#1B3B32] bg-[#1B3B32] text-white"
                          : "border-[#E2E0D8] bg-white text-[#3F3F46] hover:bg-[#F5F4F0]",
                      )}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#EAE8E2] bg-[#FAF9F6] px-6 py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={async () => {
              await controller.resetBrand(mode);
              setDraft(getDefaultBrand(mode));
              setDirty(false);
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] transition hover:text-[#18181B]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset defaults
          </button>
          <span className="hidden text-[12px] text-[#71717A] sm:inline">
            Last updated by {draft.updatedBy === "sia" ? "SIA" : "you"} · {formatRelativeDate(draft.updatedAt)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[#DDDAD2] bg-white px-3.5 text-[13px] font-medium text-[#3F3F46] transition hover:bg-[#F3F2EE]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!dirty}
            className="h-9 rounded-lg bg-[#1B3B32] px-4 text-[13px] font-medium text-white transition hover:bg-[#244D41] disabled:opacity-45"
          >
            Save changes
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Globe,
  Heart,
  MapPin,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react";
import { MARKET_SHORT } from "@/lib/defaults";
import type { BrandMemory, Draft, Market, OutputFormat, Tone, VoiceCheckResult } from "@/lib/types";
import { cn, getInitials } from "@/lib/utils";

interface ArtifactRendererProps {
  draft: Draft;
  format: OutputFormat;
  market: Market;
  tone: Tone;
  brandName: string;
  brandRole?: string;
  isGenerating?: boolean;
  className?: string;
}

function EnergyBrandVisual({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Illustrative clean-energy visual preview"
      className={cn(
        "relative overflow-hidden bg-gradient-to-br from-[#0F3528] via-[#176747] to-[#9BBE4D]",
        className,
      )}
    >
      <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border border-white/15" />
      <div className="absolute -right-2 -top-12 h-40 w-40 rounded-full border border-white/15" />
      <div className="absolute bottom-[-38px] left-[12%] h-28 w-28 rounded-full bg-[#D9E7A8]/20 blur-xl" />
      <svg
        aria-hidden="true"
        viewBox="0 0 640 220"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-70"
      >
        <path d="M0 170 C100 144 150 184 250 156 S430 137 640 162 V220 H0Z" fill="#DCEAB6" fillOpacity=".22" />
        <path d="M0 184 C120 158 180 203 300 174 S490 160 640 184" fill="none" stroke="#F6F5F0" strokeOpacity=".38" />
        <g fill="none" stroke="#F6F5F0" strokeOpacity=".62" strokeWidth="2">
          <path d="M462 150V70M462 70l-27-18M462 70l28-20M462 70l-2 32" />
          <path d="M535 160V94M535 94l-22-15M535 94l23-16M535 94l-1 27" />
        </g>
        <circle cx="548" cy="48" r="20" fill="#F4D675" fillOpacity=".78" />
      </svg>
      <span className="absolute bottom-3 left-4 rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.13em] text-white/90">
        Sector-inspired visual
      </span>
    </div>
  );
}

function BrandVisualPreview({
  brandName,
  isCleanEnergyBrand,
  className,
}: {
  brandName: string;
  isCleanEnergyBrand: boolean;
  className?: string;
}) {
  if (isCleanEnergyBrand) return <EnergyBrandVisual className={className} />;

  return (
    <div
      role="img"
      aria-label={`Illustrative brand visual preview for ${brandName}`}
      className={cn("relative overflow-hidden bg-[#F1EEE7]", className)}
    >
      <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-[#D9E5DC]" />
      <div className="absolute -right-2 -top-12 h-40 w-40 rounded-full border border-[#1B3B32]/15" />
      <div className="absolute bottom-[-38px] left-[12%] h-28 w-28 rounded-full bg-[#D8CBAE]/50 blur-xl" />
      <div className="relative flex h-full items-center gap-3 px-6">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1B3B32] text-[12px] font-semibold tracking-wide text-white">
          {getInitials(brandName)}
        </div>
        <div>
          <p className="max-w-[220px] truncate text-[13px] font-semibold text-[#18181B]">{brandName}</p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.13em] text-[#52525B]">Brand visual preview</p>
        </div>
      </div>
    </div>
  );
}

export function ArtifactRenderer({
  draft,
  format,
  market,
  tone,
  brandName,
  brandRole,
  isGenerating = false,
  className,
}: ArtifactRendererProps) {
  const displayName = brandName.trim() || "Sorsiri";
  const initials = getInitials(displayName);
  const handle = `@${displayName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sorsiri"}`;
  const hasContent = Boolean(draft.title.trim() || draft.body.trim());
  const isCleanEnergyBrand = /\b(greenko|renewable|clean energy|energy|solar|wind|hydro|hydrogen|battery|storage)\b/i.test(
    `${displayName} ${brandRole ?? ""} ${draft.title} ${draft.body}`,
  );

  if (!hasContent && isGenerating) {
    return (
      <div className={cn("rounded-2xl border border-[#E6E4DE] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)]", className)}>
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-full bg-[#ECEAE4]" />
          <div className="space-y-1.5">
            <div className="h-3 w-28 animate-pulse rounded bg-[#ECEAE4]" />
            <div className="h-2.5 w-40 animate-pulse rounded bg-[#F3F2EE]" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          <div className="h-4 w-4/5 animate-pulse rounded bg-[#ECEAE4]" />
          <div className="h-3 w-full animate-pulse rounded bg-[#F3F2EE]" />
          <div className="h-3 w-11/12 animate-pulse rounded bg-[#F3F2EE]" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-[#F3F2EE]" />
        </div>
      </div>
    );
  }

  if (!hasContent) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D5CC] bg-white/70 px-6 py-14 text-center",
          className,
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3F1] text-[#1B3B32]">
          <Globe className="h-4 w-4" strokeWidth={1.6} />
        </div>
        <p className="mt-3.5 text-[14px] font-medium text-[#18181B]">No active draft yet</p>
        <p className="mt-1 max-w-[260px] text-[13px] leading-relaxed text-[#71717A]">
          Ask SIA to draft a post, or switch to Edit to write directly into shared state.
        </p>
      </div>
    );
  }

  const paragraphs = draft.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  if (format === "x") {
    const composedLen = [draft.body.trim(), draft.hashtags.join(" ")].filter(Boolean).join("\n\n").length;
    const over = composedLen > 280;
    return (
      <article
        className={cn(
          "overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white p-5 shadow-[0_1px_3px_rgba(24,24,27,0.04)]",
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold tracking-wide text-[#F6F5F0]",
              isCleanEnergyBrand ? "bg-[#327A43]" : "bg-[#1B3B32]",
            )}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[14px] font-semibold text-[#18181B]">{displayName}</span>
                <span className="truncate text-[13px] text-[#71717A]">{handle}</span>
                <span className="text-[#A1A1AA]">·</span>
                <span className="text-[12px] text-[#71717A]">{MARKET_SHORT[market]}</span>
              </div>
              <span className="rounded-md bg-[#F4F3EF] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#52525B]">
                𝕏
              </span>
            </div>
            <p className="mt-2.5 whitespace-pre-line text-[14.5px] leading-[1.6] text-[#18181B]">{draft.body}</p>
            {draft.hashtags.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-1.5 text-[13.5px] font-medium text-[#1B3B32]">
                {draft.hashtags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </p>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-[#F0EEE9] pt-3 text-[#71717A]">
              <div className="flex items-center gap-5">
                <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.6} />
                <Repeat2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                <Heart className="h-3.5 w-3.5" strokeWidth={1.6} />
                <Share2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  over ? "font-medium text-[#991B1B]" : "text-[#71717A]",
                )}
              >
                {composedLen}/280
              </span>
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (format === "website") {
    const ctaParagraph = paragraphs.find((p) => /^cta:\s*/i.test(p));
    const ctaLabel = ctaParagraph ? ctaParagraph.replace(/^cta:\s*/i, "").trim() : "Get started";
    const bodyParagraphs = paragraphs.filter((p) => !/^cta:\s*/i.test(p));
    const lead = bodyParagraphs[0];
    const rest = bodyParagraphs.slice(1);
    const domain = `${displayName.toLowerCase().replace(/[^a-z0-9]/g, "") || "sorsiri"}.in`;

    return (
      <article
        className={cn(
          "overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white shadow-[0_1px_3px_rgba(24,24,27,0.04)]",
          className,
        )}
      >
        <div className="flex items-center justify-between border-b border-[#ECEAE4] bg-[#F7F6F2] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D9D6CE]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#D9D6CE]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#D9D6CE]" />
          </div>
          <div className="rounded-md border border-[#E6E4DE] bg-white px-3 py-0.5 font-mono text-[11px] text-[#71717A]">
            {domain}/{MARKET_SHORT[market].toLowerCase()}
          </div>
          <span className="text-[11px] text-[#71717A]">{tone}</span>
        </div>

        <div className="relative h-32 w-full overflow-hidden bg-[#F2EFE9]">
          <BrandVisualPreview
            brandName={displayName}
            isCleanEnergyBrand={isCleanEnergyBrand}
            className="h-full w-full"
          />
        </div>

        <div className="-mt-4 relative px-6 pb-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#1B3B32]">
            {displayName} · {market}
          </p>
          <h3 className="mt-2 font-serif text-[26px] font-medium leading-[1.18] tracking-[-0.015em] text-[#18181B]">
            {draft.title}
          </h3>
          {lead && <p className="mt-3 text-[14.5px] leading-[1.6] text-[#3F3F46]">{lead}</p>}
          {rest.length > 0 && (
            <div className="mt-3.5 space-y-2.5 border-t border-[#F0EEE9] pt-3.5 text-[13px] leading-[1.65] text-[#52525B]">
              {rest.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B3B32] px-4 py-2 text-[13px] font-medium text-white">
              {ctaLabel}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
            <span className="text-[12px] text-[#71717A]">Preview CTA</span>
          </div>
        </div>
      </article>
    );
  }

  if (format === "hiring") {
    return (
      <article
        className={cn(
          "overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white shadow-[0_1px_3px_rgba(24,24,27,0.04)]",
          className,
        )}
      >
        <div className="relative overflow-hidden border-b border-[#ECEAE4] bg-[#1B3B32] px-6 py-5 text-[#F6F5F0]">
          <BrandVisualPreview
            brandName={displayName}
            isCleanEnergyBrand={isCleanEnergyBrand}
            className="pointer-events-none absolute inset-0 opacity-60"
          />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#DCE7E2]">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-medium">
                <Briefcase className="h-3 w-3" /> Open role
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {market}
              </span>
              <span>· {displayName}</span>
            </div>
            <h3 className="mt-3 font-serif text-[23px] font-medium leading-[1.22] text-white">{draft.title}</h3>
          </div>
        </div>
        <div className="space-y-3 px-6 py-5 text-[13.5px] leading-[1.68] text-[#27272A]">
          {paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
          {draft.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 text-[12.5px] font-medium text-[#1B3B32]">
              {draft.hashtags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}
        </div>
      </article>
    );
  }

  // LinkedIn (default)
  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border border-[#E6E4DE] bg-white shadow-[0_1px_3px_rgba(24,24,27,0.04)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold tracking-wide text-[#F6F5F0]",
              isCleanEnergyBrand ? "bg-[#327A43]" : "bg-[#1B3B32]",
            )}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-tight text-[#18181B]">{displayName}</p>
            <p className="mt-0.5 truncate text-[12px] text-[#71717A]">
              {brandRole || "Brand workspace"}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-md border border-[#E6E4DE] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
          LinkedIn
        </span>
      </div>

      <div className="px-5 pb-4 pt-4">
        {draft.title && (
          <h3 className="text-[15.5px] font-semibold leading-[1.4] tracking-[-0.01em] text-[#18181B]">
            {draft.title}
          </h3>
        )}
        <div className="mt-3 space-y-3 text-[13.5px] leading-[1.68] text-[#27272A]">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>
        {draft.hashtags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1 text-[13px] font-medium text-[#1B3B32]">
            {draft.hashtags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[#F0EEE9] px-5 py-2.5 text-[12px] text-[#71717A]">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-1.5">
            <ThumbsUp className="h-3.5 w-3.5" strokeWidth={1.6} /> Like
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.6} /> Comment
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Repeat2 className="h-3.5 w-3.5" strokeWidth={1.6} /> Repost
          </span>
        </div>
        <Send className="h-3.5 w-3.5" strokeWidth={1.6} />
      </div>
    </article>
  );
}

export function VoiceGuardrailBar({
  check,
  brand,
  onFixVoice,
  disabled,
}: {
  check: VoiceCheckResult;
  brand: BrandMemory;
  onFixVoice?: () => void;
  disabled?: boolean;
}) {
  if (check.score === "empty") return null;

  const hasIssues = check.flaggedAvoid.length > 0 || check.overLimit;

  return (
    <div
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-[12.5px]",
        hasIssues
          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]"
          : "border-[#E6E4DE] bg-white text-[#52525B]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasIssues ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
          )}
          <span className="font-medium text-[#18181B]">
            {hasIssues ? "Voice check needs review" : "Voice aligned"}
          </span>
          <span className="text-[#71717A]">
            · {check.wordCount} words
            {check.charLimit ? ` · ${check.charCount}/${check.charLimit} chars` : ""}
          </span>
        </div>
        {hasIssues && onFixVoice && (
          <button
            type="button"
            disabled={disabled}
            onClick={onFixVoice}
            className="rounded-md bg-[#1B3B32] px-2.5 py-1 text-[11.5px] font-medium text-white transition hover:bg-[#244D41] disabled:opacity-50"
          >
            Fix with SIA
          </button>
        )}
      </div>

      {check.flaggedAvoid.length > 0 && (
        <p className="mt-1.5 text-[12px] text-[#92400E]">
          Contains avoided {check.flaggedAvoid.length === 1 ? "term" : "terms"}:{" "}
          <span className="font-medium">{check.flaggedAvoid.map((w) => `“${w}”`).join(", ")}</span>
        </p>
      )}
      {check.overLimit && check.charLimit && (
        <p className="mt-1 text-[12px] text-[#92400E]">
          Exceeds the {check.charLimit}-character limit by {check.charCount - check.charLimit} characters.
        </p>
      )}
      {!hasIssues && brand.wordsUse.length > 0 && (
        <p className="mt-1 text-[12px] text-[#71717A]">
          {check.matchedUse.length > 0
            ? `Uses preferred terms: ${check.matchedUse.slice(0, 3).join(", ")}`
            : "0 avoided terms detected"}
        </p>
      )}
    </div>
  );
}

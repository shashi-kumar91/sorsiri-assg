"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import type { ToastItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[60] flex max-w-sm flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            "animate-fade-up pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] shadow-[0_10px_30px_-8px_rgba(24,24,27,0.28)]",
            toast.tone === "error"
              ? "border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]"
              : "border-zinc-800 bg-[#18181B] text-[#FAF9F6]",
          )}
        >
          {toast.tone === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          ) : toast.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#86EFAC]" />
          ) : null}
          <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
          {toast.action && toast.actionLabel && (
            <button
              type="button"
              onClick={() => {
                toast.action?.();
                onDismiss(toast.id);
              }}
              className="shrink-0 rounded-md bg-white/15 px-2 py-1 text-[12px] font-medium text-white transition hover:bg-white/25"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

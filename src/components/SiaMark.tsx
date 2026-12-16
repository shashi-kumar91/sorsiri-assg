"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Briefcase, FileText, Globe, MessageSquare, X } from "lucide-react";
import type { OutputFormat } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SiaMark({ className, size = "md" }: { className?: string; size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm" ? "h-6 w-6 rounded-[7px]" : size === "lg" ? "h-10 w-10 rounded-xl" : "h-7 w-7 rounded-lg";
  const iconSize = size === "sm" ? 13 : size === "lg" ? 20 : 15;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-[#1B3B32] text-[#F6F5F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        dims,
        className,
      )}
      aria-hidden="true"
    >
      <svg width={iconSize} height={iconSize} viewBox="0 0 20 20" fill="none">
        <path
          d="M14.2 5.9C13.3 4.8 11.8 4.2 10 4.2C7.4 4.2 5.7 5.5 5.7 7.3C5.7 9.1 7.2 9.8 10 10.3C12.8 10.8 14.5 11.6 14.5 13.5C14.5 15.4 12.6 16.6 9.9 16.6C7.8 16.6 6.1 15.8 5.2 14.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="14.5" cy="4.2" r="1.15" fill="#C9D8D2" />
      </svg>
    </span>
  );
}

export function FormatIcon({ format, className }: { format: OutputFormat; className?: string }) {
  const cls = cn("h-3.5 w-3.5 shrink-0", className);
  switch (format) {
    case "linkedin":
      return <FileText className={cls} strokeWidth={1.75} />;
    case "x":
      return <MessageSquare className={cls} strokeWidth={1.75} />;
    case "website":
      return <Globe className={cls} strokeWidth={1.75} />;
    case "hiring":
      return <Briefcase className={cls} strokeWidth={1.75} />;
  }
}

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  hideHeader?: boolean;
  bodyClassName?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalShell({
  open,
  onClose,
  title,
  description,
  maxWidthClass = "max-w-3xl",
  headerExtra,
  children,
  hideHeader = false,
  bodyClassName,
}: ModalShellProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const auto = panel.querySelector<HTMLElement>("[data-autofocus]");
      if (auto) {
        auto.focus();
        return;
      }
      const first = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      (first ?? panel).focus();
    }, 10);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab" && panelRef.current) {
        const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null,
        );
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      openerRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-3 backdrop-blur-[2px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "animate-modal-in flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl border border-[#E4E2DC] bg-white shadow-[0_24px_64px_-16px_rgba(24,24,27,0.22)] outline-none",
          maxWidthClass,
        )}
      >
        {!hideHeader && (
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EAE8E2] px-6 py-4">
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#18181B]">{title}</h2>
              {description && <p className="mt-0.5 text-[13px] text-[#71717A]">{description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerExtra}
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition hover:bg-[#F3F2EE] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        <div className={cn("min-h-0 flex-1 overflow-y-auto", bodyClassName)}>{children}</div>
      </div>
    </div>
  );
}

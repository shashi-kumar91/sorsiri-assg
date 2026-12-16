"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#E6E4DE] bg-[#F7F6F3]">
      <div className="flex items-center justify-between border-b border-[#E6E4DE] px-3.5 py-1.5 text-[11px] text-[#71717A]">
        <span className="font-mono lowercase">{lang || "text"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#52525B] transition hover:bg-[#EAE8E2] hover:text-[#18181B]"
        >
          {copied ? <Check className="h-3 w-3 text-[#166534]" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-relaxed text-[#18181B]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function isSafeHref(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#18181B]">
          {renderInline(token.slice(2, -2), key)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-[#E6E4DE] bg-[#F4F3EF] px-1.5 py-0.5 font-mono text-[12.5px] text-[#1B3B32]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic text-[#27272A]">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#1B3B32] underline decoration-[#C8D7D1] underline-offset-2 transition hover:decoration-[#1B3B32]"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownContent({ content, className }: { content: string; className?: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<CodeBlock key={`b-${blockKey++}`} code={codeLines.join("\n")} lang={lang} />);
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={`b-${blockKey++}`} className="my-4 border-[#E6E4DE]" />);
      i++;
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2];
      const cls =
        level === 1
          ? "mt-4 mb-2 text-[17px] font-semibold tracking-[-0.015em] text-[#18181B]"
          : level === 2
            ? "mt-3.5 mb-1.5 text-[15px] font-semibold tracking-[-0.01em] text-[#18181B]"
            : "mt-3 mb-1 text-[14px] font-semibold text-[#18181B]";
      blocks.push(
        <p key={`b-${blockKey++}`} className={cls}>
          {renderInline(text, `h-${blockKey}`)}
        </p>,
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={`b-${blockKey++}`}
          className="my-3 rounded-r-lg border-l-2 border-[#1B3B32]/40 bg-[#F7F6F2] px-3.5 py-2 text-[13.5px] leading-relaxed text-[#3F3F46]"
        >
          {renderInline(quoteLines.join(" "), `q-${blockKey}`)}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`b-${blockKey++}`} className="my-2.5 space-y-1.5 pl-4">
          {items.map((item, idx) => (
            <li key={idx} className="relative pl-1 text-[14.5px] leading-[1.65] text-[#27272A] before:absolute before:-left-3 before:top-[0.68em] before:h-1 before:w-1 before:rounded-full before:bg-[#1B3B32]/55">
              {renderInline(item, `ul-${blockKey}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`b-${blockKey++}`} className="my-2.5 list-decimal space-y-1.5 pl-5 marker:text-[13px] marker:font-medium marker:text-[#71717A]">
          {items.map((item, idx) => (
            <li key={idx} className="pl-1 text-[14.5px] leading-[1.65] text-[#27272A]">
              {renderInline(item, `ol-${blockKey}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(```|#{1,3}\s|>\s?|[-*]\s|\d+\.\s|---+$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={`b-${blockKey++}`} className="my-2 text-[14.5px] leading-[1.68] text-[#27272A] first:mt-0 last:mb-0">
        {renderInline(paraLines.join(" "), `p-${blockKey}`)}
      </p>,
    );
  }

  return <div className={cn("min-w-0 break-words", className)}>{blocks}</div>;
}

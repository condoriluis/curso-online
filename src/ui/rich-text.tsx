import Link from "next/link";
import type { ReactNode } from "react";

/** Texto con formato mínimo: ## título, listas con - o 1., **negrita** y [enlace](dirección). Nunca inserta HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    if (part.startsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (!link) return part;
    const [, label, href] = link as unknown as [string, string, string];
    if (/^\/(?![/\\])/.test(href)) return <Link key={i} className="link" href={href}>{label}</Link>;
    return /^(https?:\/\/|mailto:)/i.test(href) ? <a key={i} className="link" href={href} rel="noopener noreferrer">{label}</a> : label;
  });
}
export function RichText({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").replace(/^(##+ .*)$/gm, "\n$1\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-4">{blocks.map((b, i) => {
      if (/^###+ /.test(b)) return <h3 key={i} className="pt-3 text-xl">{inline(b.replace(/^#+ /, ""))}</h3>;
      if (b.startsWith("## ")) return <h2 key={i} className="pt-5 text-2xl">{inline(b.slice(3))}</h2>;
      const lines = b.split("\n");
      if (lines.every((l) => /^- /.test(l))) return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, n) => <li key={n}>{inline(l.slice(2))}</li>)}</ul>;
      if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i} className="num list-decimal space-y-1 pl-6">{lines.map((l, n) => <li key={n}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
      return <p key={i}>{lines.flatMap((l, n) => [n > 0 && <br key={`b${n}`} />, ...inline(l)])}</p>;
    })}</div>
  );
}

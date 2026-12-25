import Link from "next/link";
import type { ReactNode } from "react";
import { CopyCode } from "./copy-code";

/** Texto con formato mínimo: ## título, listas con - o 1., **negrita**, [enlace](dirección), `código` y bloques entre líneas ```. Nunca inserta HTML. */
export function inline(text: string): ReactNode[] {
  return text.split(/(`[^`\n]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    if (/^`[^`]+`$/.test(part)) return <code key={i} className="rounded-sm bg-tint px-1 py-0.5 font-mono text-[0.88em] break-words">{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (!link) return part;
    const [, label, href] = link as unknown as [string, string, string];
    if (/^\/(?![/\\])/.test(href)) return <Link key={i} className="link" href={href}>{label}</Link>;
    return /^(https?:\/\/|mailto:)/i.test(href) ? <a key={i} className="link" href={href} rel="noopener noreferrer">{label}</a> : label;
  });
}

const LANGUAGES: Record<string, string> = { salida: "Resultado", bash: "Terminal", powershell: "PowerShell", text: "Texto", js: "JavaScript", ts: "TypeScript", html: "HTML", css: "CSS", json: "JSON", sql: "SQL", markdown: "Markdown", yaml: "YAML" };

/** La etiqueta es el lenguaje y, si sigue algo, el nombre del archivo: se muestra lo más preciso. */
function Code({ label, code }: { label: string; code: string }) {
  const [language = "", ...file] = label.split(" ");
  const name = file.join(" ") || LANGUAGES[language] || language || "Código";
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-band">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line py-1 pl-4 pr-1 text-sm text-soft"><span className="min-w-0 break-words">{name}</span>{label !== "salida" && <CopyCode code={code} />}</figcaption>
      <pre role="group" tabIndex={0} aria-label={name} className="overflow-x-auto px-4 py-3 font-mono text-[0.9rem] leading-relaxed"><code>{code}</code></pre>
    </figure>
  );
}

/** Separa los bloques de código del resto, para que nada de su interior reciba formato. */
export function RichText({ text }: { text: string }) {
  const source = text.replace(/\r/g, ""), parts: ReactNode[] = [];
  let from = 0;
  const prose = (to: number) => { const t = source.slice(from, to); if (t.trim()) parts.push(<Prose key={from} text={t} />); };
  for (const m of source.matchAll(/^(`{3,})([^`\n]*)\n([\s\S]*?)\n\1 *$/gm)) {
    prose(m.index);
    parts.push(<Code key={`c${m.index}`} label={m[2]!.trim()} code={m[3]!} />);
    from = m.index + m[0].length;
  }
  prose(source.length);
  return <div className="space-y-4">{parts}</div>;
}

function Prose({ text }: { text: string }) {
  const blocks = text.replace(/^(##+ .*)$/gm, "\n$1\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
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

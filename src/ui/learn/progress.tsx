import Link from "next/link";
import { Check } from "lucide-react";
import { duration, plural } from "@/modules/format";
import { lessonTypes } from "../editor/lesson-types";

export function Progress({ value, label }: { value: { done: number; total: number; pct: number }; label: string }) {
  return (
    <div>
      <div role="progressbar" aria-label={label} aria-valuenow={value.pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-sm bg-line"><div className="h-full bg-progress" style={{ width: `${value.pct}%` }} /></div>
      <p className="num mt-1.5 text-sm text-soft">{value.done} de {plural(value.total, "clase", "clases")}, {value.pct} %</p>
    </div>
  );
}

type Module = { id: string; title: string; lessons: { id: string; title: string; type: keyof typeof lessonTypes; durationSec: number; isRequired: boolean }[] };

export function Syllabus({ slug, modules, current, done }: { slug: string; modules: Module[]; current: string; done: ReadonlySet<string> }) {
  return (
    <ol>
      {modules.map((m, i) => (
        <li key={m.id} className="border-t border-line pb-3 pt-4 first:border-0">
          <h3 className="num flex gap-3 px-3 text-lg"><span className="text-action">{String(i + 1).padStart(2, "0")}</span>{m.title}</h3>
          <ol className="mt-2">{m.lessons.map((l) => (
            <li key={l.id}><Link href={`/aprender/${slug}/${l.id}`} aria-current={l.id === current ? "page" : undefined} className="flex gap-3 rounded-md px-3 py-2 hover:bg-tint aria-[current=page]:bg-tint aria-[current=page]:font-semibold">
              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${done.has(l.id) ? "border-progress bg-progress text-page" : "border-field"}`}>{done.has(l.id) && <Check aria-label="Completada:" className="size-3.5" strokeWidth={3} />}</span>
              <span className="min-w-0">{l.title}<span className="num block text-sm font-normal text-soft">{lessonTypes[l.type]}, {duration(l.durationSec)}{!l.isRequired && ", opcional"}</span></span>
            </Link></li>
          ))}</ol>
        </li>
      ))}
    </ol>
  );
}

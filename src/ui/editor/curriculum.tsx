"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState, type DragEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import * as a from "@/modules/authoring/actions";
import { orderOf, placeLesson, placeModule, stepLesson } from "@/modules/authoring/rules";
import { duration } from "@/modules/format";
import { buttonClass, inputClass, Notice, Tag } from "../kit";
import { useAction } from "./action";
import { lessonTypes } from "./lesson-types";

type Lesson = { id: string; title: string; type: keyof typeof lessonTypes; durationSec: number; isPreview: boolean; isVisible: boolean; problem: string | null };
type Module = { id: string; title: string; lessons: Lesson[] };
type Drag = { kind: "lesson" | "module"; id: string } | null;

const iconButton = "grid size-9 place-items-center rounded-md hover:bg-tint disabled:opacity-35";

export function Curriculum({ course, modules, locked }: { course: string; modules: Module[]; locked: boolean }) {
  const [tree, setTree] = useOptimistic(modules);
  const [drag, setDrag] = useState<Drag>(null);
  const [over, setOver] = useState("");
  const [error, setError] = useState("");
  const [announcement, announce] = useState("");

  function reorder(next: Module[], focus?: string) {
    if (JSON.stringify(orderOf(next)) === JSON.stringify(orderOf(tree))) return;
    setError("");
    startTransition(async () => {
      setTree(next);
      const r = await a.saveOrder(course, orderOf(next)).catch(() => ({ ok: false as const, message: "Sin conexión. No se guardó el orden." }));
      if (!r.ok) setError(r.message);
    });
    // Al cambiar de módulo el botón se vuelve a crear: se le devuelve el foco.
    if (focus) requestAnimationFrame(() => {
      const target = document.getElementById(focus) as HTMLButtonElement | null;
      (target?.disabled ? (target.parentElement?.querySelector("button:not(:disabled)") as HTMLElement | null) : target)?.focus();
    });
  }
  const moveLesson = (l: Lesson, step: 1 | -1) => {
    const next = stepLesson(tree, l.id, step);
    const m = next.find((x) => x.lessons.some((y) => y.id === l.id))!;
    announce(`${l.title}: posición ${m.lessons.findIndex((y) => y.id === l.id) + 1} de ${m.lessons.length} en ${m.title}`);
    reorder(next, `${step === 1 ? "bajar" : "subir"}-${l.id}`);
  };
  const moveModule = (m: Module, index: number, step: 1 | -1) => {
    announce(`${m.title}: módulo ${index + step + 1} de ${tree.length}`);
    reorder(placeModule(tree, m.id, index + step), `${step === 1 ? "bajar" : "subir"}-${m.id}`);
  };
  const dropZone = (key: string, kind: "lesson" | "module", drop: () => void) => ({
    onDragOver: (e: DragEvent) => { if (drag?.kind === kind) { e.preventDefault(); e.stopPropagation(); setOver(key); } },
    onDrop: (e: DragEvent) => { if (drag?.kind === kind) { e.preventDefault(); e.stopPropagation(); drop(); setDrag(null); setOver(""); } },
  });
  const handle = (kind: "lesson" | "module", id: string) => locked ? null : (
    <span aria-hidden draggable className="cursor-grab text-soft max-sm:hidden" onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); setDrag({ kind, id }); }} onDragEnd={() => { setDrag(null); setOver(""); }}><GripVertical className="size-5" /></span>
  );

  return (
    <div className="space-y-8">
      <p className="sr-only" role="status">{announcement}</p>
      {error && <Notice ok={false}>{error}</Notice>}
      <ol className="space-y-8">
        {tree.map((m, i) => (
          <li key={m.id} className={`border-t-2 ${over === m.id ? "border-progress" : "border-ink"}`} {...dropZone(m.id, "module", () => drag && reorder(placeModule(tree, drag.id, i)))}>
            <ModuleHeader course={course} module={m} index={i} locked={locked} handle={handle("module", m.id)}>
              <button type="button" id={`subir-${m.id}`} className={iconButton} disabled={i === 0} aria-label={`Subir módulo ${m.title}`} onClick={() => moveModule(m, i, -1)}><ArrowUp aria-hidden className="size-4" /></button>
              <button type="button" id={`bajar-${m.id}`} className={iconButton} disabled={i === tree.length - 1} aria-label={`Bajar módulo ${m.title}`} onClick={() => moveModule(m, i, 1)}><ArrowDown aria-hidden className="size-4" /></button>
            </ModuleHeader>
            <ol>
              {m.lessons.map((l, k) => (
                <li key={l.id} className={`flex items-center gap-3 border-t py-2.5 ${over === l.id ? "border-progress" : "border-line"} ${drag?.id === l.id ? "opacity-50" : ""}`} {...dropZone(l.id, "lesson", () => drag && reorder(placeLesson(tree, drag.id, m.id, k)))}>
                  {handle("lesson", l.id)}
                  <div className="min-w-0 flex-1">
                    <Link href={`/instructor/cursos/${course}/temario/${l.id}`} className="font-medium hover:text-action">{l.title}</Link>
                    <p className="num mt-0.5 flex flex-wrap items-center gap-2 text-sm text-soft"><span>{lessonTypes[l.type]}{l.durationSec > 0 && `, ${duration(l.durationSec)}`}</span>{l.isPreview && <Tag strong>Muestra</Tag>}{!l.isVisible && <Tag>Oculta</Tag>}{l.problem && <span className="font-medium text-progress">{l.problem[0]!.toUpperCase() + l.problem.slice(1)}</span>}</p>
                  </div>
                  {!locked && <div className="flex">
                    <button type="button" id={`subir-${l.id}`} className={iconButton} disabled={i === 0 && k === 0} aria-label={`Subir ${l.title}`} onClick={() => moveLesson(l, -1)}><ArrowUp aria-hidden className="size-4" /></button>
                    <button type="button" id={`bajar-${l.id}`} className={iconButton} disabled={i === tree.length - 1 && k === m.lessons.length - 1} aria-label={`Bajar ${l.title}`} onClick={() => moveLesson(l, 1)}><ArrowDown aria-hidden className="size-4" /></button>
                  </div>}
                </li>
              ))}
              <li className={`border-t pt-3 ${over === `fin-${m.id}` ? "border-progress" : "border-line"}`} {...dropZone(`fin-${m.id}`, "lesson", () => drag && reorder(placeLesson(tree, drag.id, m.id, m.lessons.length)))}>
                {!m.lessons.length && <p className="mb-3 text-soft">Este módulo aún no tiene clases.</p>}
                {!locked && <AddLesson course={course} module={m} />}
              </li>
            </ol>
          </li>
        ))}
      </ol>
      {!locked && <AddModule course={course} />}
    </div>
  );
}

function ModuleHeader({ course, module: m, index, locked, handle, children }: { course: string; module: Module; index: number; locked: boolean; handle: React.ReactNode; children: React.ReactNode }) {
  const [editing, setEditing] = useState(false);
  const { pending, error, act } = useAction();
  return (
    <div className="py-3">
      {editing ? (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const title = String(new FormData(e.currentTarget).get("title")); act(() => a.renameModule(course, m.id, title), () => setEditing(false)); }}>
          <input name="title" aria-label="Título del módulo" autoFocus defaultValue={m.title} maxLength={120} required className={`${inputClass} min-w-0 flex-1`} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} />
          <button className={buttonClass()} disabled={pending}>Guardar</button>
          <button type="button" className={buttonClass("secondary")} onClick={() => setEditing(false)}>Cancelar</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {handle}<span className="num font-display text-xl text-action">{String(index + 1).padStart(2, "0")}</span>
          <h2 className="min-w-0 flex-1 text-xl">{m.title}</h2>
          {!locked && <div className="flex items-center"><button type="button" className="px-2 py-1.5 text-sm font-semibold hover:text-action" onClick={() => setEditing(true)}>Renombrar</button>
            {!m.lessons.length && <button type="button" disabled={pending} className="px-2 py-1.5 text-sm font-semibold text-danger" onClick={() => act(() => a.deleteModule(course, m.id))}>Eliminar</button>}{children}</div>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </div>
  );
}

function AddLesson({ course, module: m }: { course: string; module: Module }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, error, act } = useAction();
  if (!open) return <button type="button" className={buttonClass("secondary", true)} aria-label={`Agregar clase a ${m.title}`} onClick={() => setOpen(true)}>Agregar clase</button>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const input = Object.fromEntries(new FormData(e.currentTarget)); act(() => a.addLesson(course, m.id, input), (id) => router.push(`/instructor/cursos/${course}/temario/${id}`)); }}>
      <div className="flex flex-wrap gap-2">
        <input name="title" aria-label="Título de la clase nueva" placeholder="Título de la clase" autoFocus required minLength={3} maxLength={120} className={`${inputClass} min-w-52 flex-1`} />
        <select name="type" aria-label="Tipo de clase" className={`${inputClass} sm:max-w-48`}>{Object.entries(lessonTypes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <div className="flex gap-2"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Creando…" : "Crear clase"}</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(false)}>Cancelar</button></div>
      {error && <p role="alert" className="text-sm text-danger">{error.message}</p>}
    </form>
  );
}

function AddModule({ course }: { course: string }) {
  const { pending, error, act } = useAction();
  return (
    <form className="border-t-2 border-line pt-5" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; act(() => a.addModule(course, String(new FormData(form).get("title"))), () => form.reset()); }}>
      <label htmlFor="modulo-nuevo" className="mb-1.5 block font-semibold">Módulo nuevo</label>
      <div className="flex flex-wrap gap-2"><input id="modulo-nuevo" name="title" required minLength={3} maxLength={120} placeholder="Título del módulo" className={`${inputClass} min-w-52 flex-1`} /><button className={buttonClass("secondary")} disabled={pending}>Agregar módulo</button></div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </form>
  );
}

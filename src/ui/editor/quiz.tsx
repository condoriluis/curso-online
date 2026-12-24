"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import * as a from "@/modules/authoring/actions";
import { LIMITS } from "@/modules/authoring/rules";
import { buttonClass, Field, inputClass } from "../kit";
import { Check } from "./forms";
import { SaveBar, useSaver } from "./save";

type Option = { key: string; text: string; isCorrect: boolean };
type Question = { key: string; text: string; explanation: string; options: Option[] };
export type QuizValue = { passPct: string; maxAttempts: string; shuffle: boolean; questions: Question[] };

const icon = "grid size-10 shrink-0 place-items-center rounded-md hover:bg-tint disabled:opacity-35";
const option = (): Option => ({ key: crypto.randomUUID(), text: "", isCorrect: false });

/** Un cuestionario se guarda entero y a pedido: a medio escribir no cumple las reglas. */
export function QuizEditor({ course, lesson, initial, live }: { course: string; lesson: string; initial: QuizValue; live: boolean }) {
  const [v, setV] = useState(initial);
  const saver = useSaver(v, (d) => a.saveQuiz(course, lesson, {
    passPct: Number(d.passPct), maxAttempts: d.maxAttempts.trim() ? Number(d.maxAttempts) : null, shuffle: d.shuffle,
    questions: d.questions.map((q) => ({ text: q.text, explanation: q.explanation, options: q.options.map(({ text, isCorrect }) => ({ text, isCorrect })) })),
  }), false);
  const edit = (i: number, patch: Partial<Question>) => setV({ ...v, questions: v.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const move = (i: number, step: number) => { const next = [...v.questions]; [next[i], next[i + step]] = [next[i + step]!, next[i]!]; setV({ ...v, questions: next }); };
  const problem = saver.status.state === "error" ? saver.status.field?.match(/^questions\.(\d+)/)?.[1] : undefined;
  return (
    <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); void saver.saveNow(); }}>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Porcentaje para aprobar" name="passPct" type="number" min={1} max={100} error={saver.error("passPct")} value={v.passPct} onChange={(e) => setV({ ...v, passPct: e.target.value })} />
        <Field label="Intentos permitidos" name="maxAttempts" type="number" min={1} max={50} error={saver.error("maxAttempts")} hint="Vacío: sin límite." value={v.maxAttempts} onChange={(e) => setV({ ...v, maxAttempts: e.target.value })} />
      </div>
      <Check label="Mezclar el orden de las preguntas" checked={v.shuffle} onChange={(shuffle) => setV({ ...v, shuffle })} />
      <ol className="space-y-8">
        {v.questions.map((q, i) => (
          <li key={q.key} className={`border-t-2 pt-4 ${problem === String(i) ? "border-danger" : "border-ink"}`}>
            <fieldset className="space-y-4">
              <legend className="sr-only">Pregunta {i + 1}</legend>
              <div className="flex items-center justify-between"><h3 className="text-xl">Pregunta {i + 1}</h3>
                <div className="flex">
                  <button type="button" className={icon} disabled={i === 0} aria-label={`Subir pregunta ${i + 1}`} onClick={() => move(i, -1)}><ArrowUp aria-hidden className="size-4" /></button>
                  <button type="button" className={icon} disabled={i === v.questions.length - 1} aria-label={`Bajar pregunta ${i + 1}`} onClick={() => move(i, 1)}><ArrowDown aria-hidden className="size-4" /></button>
                  <button type="button" className={`${icon} text-danger`} aria-label={`Eliminar pregunta ${i + 1}`} onClick={() => setV({ ...v, questions: v.questions.filter((_, k) => k !== i) })}><Trash2 aria-hidden className="size-4" /></button>
                </div></div>
              <Field id={`p-${q.key}`} label="Enunciado" name="text" maxLength={500} value={q.text} onChange={(e) => edit(i, { text: e.target.value })} />
              <div><p className="mb-2 font-semibold">Respuestas</p><p className="mb-3 text-sm text-soft">Marca las correctas. Puede haber más de una.</p>
                <ul className="space-y-2">{q.options.map((o, k) => {
                  const set = (patch: Partial<Option>) => edit(i, { options: q.options.map((x, n) => (n === k ? { ...x, ...patch } : x)) });
                  return <li key={o.key} className="flex items-center gap-2">
                    <input type="checkbox" className="mx-2 size-5 shrink-0 accent-(--c-action)" aria-label={`La respuesta ${k + 1} es correcta`} checked={o.isCorrect} onChange={(e) => set({ isCorrect: e.target.checked })} />
                    <input aria-label={`Respuesta ${k + 1}`} maxLength={300} className={inputClass} value={o.text} onChange={(e) => set({ text: e.target.value })} />
                    <button type="button" className={icon} disabled={q.options.length <= 2} aria-label={`Eliminar respuesta ${k + 1}`} onClick={() => edit(i, { options: q.options.filter((_, n) => n !== k) })}><Trash2 aria-hidden className="size-4" /></button>
                  </li>;
                })}</ul>
                {q.options.length < LIMITS.options && <button type="button" className={`${buttonClass("secondary", true)} mt-3`} onClick={() => edit(i, { options: [...q.options, option()] })}>Agregar respuesta</button>}
              </div>
              <Field id={`e-${q.key}`} label="Explicación (opcional)" name="explanation" maxLength={1000} hint="Se muestra después de responder." value={q.explanation} onChange={(e) => edit(i, { explanation: e.target.value })} />
            </fieldset>
          </li>
        ))}
      </ol>
      {v.questions.length < LIMITS.questions && <button type="button" className={buttonClass("secondary")} onClick={() => setV({ ...v, questions: [...v.questions, { key: crypto.randomUUID(), text: "", explanation: "", options: [option(), option()] }] })}>Agregar pregunta</button>}
      <SaveBar saver={{ ...saver, status: problem ? { ...saver.status, message: `Pregunta ${Number(problem) + 1}: ${saver.status.message}` } : saver.status }} live={live} idle="Los cuestionarios se guardan con el botón" />
    </form>
  );
}

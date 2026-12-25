"use client";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { submitQuiz } from "@/modules/learning/actions";
import { plural } from "@/modules/format";
import { useAction } from "../editor/action";
import { buttonClass, ButtonLink } from "../kit";
import { inline } from "../rich-text";
import type { Next } from "./player";

type Question = { id: string; text: string; multiple: boolean; options: { id: string; text: string }[] };
export type Attempt = { id: string; scorePct: number; passed: boolean; reveal: boolean; questions: { text: string; correct: boolean; explanation: string; options: { text: string; chosen: boolean; isCorrect: boolean | null }[] }[] };

export function Quiz({ lesson, quiz, next, preview }: { lesson: string; quiz: { passPct: number; left: number | null; passed: boolean; questions: Question[]; last?: Attempt }; next: Next; preview: boolean }) {
  const [answering, setAnswering] = useState(!quiz.last);
  const [certificate, setCertificate] = useState<string | null>(null);
  const attempts = quiz.left === null ? "Intentos sin límite" : quiz.left === 1 ? "Te queda 1 intento" : `Te quedan ${quiz.left} intentos`;
  if (answering) return <QuizForm lesson={lesson} initial={quiz.questions} intro={`Necesitas ${quiz.passPct} % para aprobar. ${preview ? "" : `${attempts}.`}`} preview={preview} onDone={(code) => { setCertificate(code); setAnswering(false); }} />;
  const last = quiz.last;
  if (!last) return <p role="status">Corrigiendo…</p>;
  return (
    <div className="max-w-prose">
      <div role="status" className="border-y border-line py-6">
        <p className={`num font-display text-5xl font-bold ${last.passed ? "text-action" : "text-progress"}`}>{last.scorePct} %</p>
        <p className="mt-2 text-lg">{last.passed ? "Aprobaste el cuestionario." : `Todavía no alcanza: necesitas ${quiz.passPct} %.`} {!last.passed && (quiz.left === 0 ? "No te quedan intentos; puedes pedir uno en las preguntas de esta clase." : `${attempts}.`)}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          {certificate && <ButtonLink href={`/certificados/${certificate}`}>Ver mi certificado</ButtonLink>}
          {last.passed && !certificate && next && <ButtonLink href={next.href}>Siguiente clase</ButtonLink>}
          {last.passed && !certificate && !next && <ButtonLink href="/aprender">Volver a mis cursos</ButtonLink>}
          {!last.passed && quiz.left !== 0 && <button type="button" className={buttonClass()} onClick={() => setAnswering(true)}>Intentar de nuevo</button>}
        </div>
      </div>
      <h2 className="mt-9 text-2xl">Tus respuestas</h2>
      {!last.reveal && <p className="mt-1 text-soft">Verás las soluciones al aprobar o al terminar tus intentos.</p>}
      <ol className="mt-5 space-y-7">{last.questions.map((q, i) => (
        <li key={i}><h3 className="flex gap-2 text-lg">{q.correct ? <Check aria-label="Bien:" className="mt-0.5 size-5 shrink-0 text-action" /> : <X aria-label="Mal:" className="mt-0.5 size-5 shrink-0 text-danger" />}<span>{inline(q.text)}</span></h3>
          <ul className="mt-2 space-y-1 pl-7">{q.options.map((o, k) => <li key={k} className={o.isCorrect ? "font-semibold text-action" : o.chosen ? "" : "text-soft"}>{inline(o.text)}{o.chosen && <span className="text-sm font-normal text-soft"> (tu respuesta)</span>}{o.isCorrect && <span className="sr-only"> (correcta)</span>}</li>)}</ul>
          {q.explanation && <p className="mt-2 pl-7 text-soft">{inline(q.explanation)}</p>}</li>
      ))}</ol>
    </div>
  );
}

function QuizForm({ lesson, initial, intro, preview, onDone }: { lesson: string; initial: Question[]; intro: string; preview: boolean; onDone: (certificate: string | null) => void }) {
  // Se fija el orden al abrir: una actualización de la página no debe mover las preguntas.
  const [questions] = useState(initial);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const { pending, error, act } = useAction();
  const missing = questions.filter((q) => !answers[q.id]?.length).length;
  return (
    <form className="max-w-prose" onSubmit={(e) => { e.preventDefault(); act(() => submitQuiz(lesson, answers), (r) => onDone(r.issued?.code ?? null)); }}>
      <p className="num text-soft">{plural(questions.length, "pregunta", "preguntas")}. {intro}</p>
      <ol className="mt-7 space-y-9">{questions.map((q, i) => (
        <li key={q.id}><fieldset>
          <legend className="font-display text-xl font-semibold leading-snug">{i + 1}. {inline(q.text)}</legend>
          {q.multiple && <p className="mt-1 text-sm text-soft">Puede haber más de una correcta.</p>}
          <div className="mt-3 space-y-2">{q.options.map((o) => {
            const on = answers[q.id]?.includes(o.id) ?? false;
            return <label key={o.id} className="flex cursor-pointer gap-3 rounded-md border border-line bg-panel px-4 py-3 hover:border-field has-checked:border-action has-checked:bg-tint">
              <input type={q.multiple ? "checkbox" : "radio"} name={q.id} checked={on} className="mt-0.5 size-5 shrink-0 accent-(--c-action)" onChange={() => setAnswers({ ...answers, [q.id]: q.multiple ? (on ? answers[q.id]!.filter((x) => x !== o.id) : [...(answers[q.id] ?? []), o.id]) : [o.id] })} />{inline(o.text)}</label>;
          })}</div>
        </fieldset></li>
      ))}</ol>
      {error && <p role="alert" className="mt-6 text-danger">{error.message}</p>}
      {preview ? <p className="mt-8 text-soft">Enseñas o administras este curso: tus respuestas no se registran.</p> : (
        <div className="mt-8 flex flex-wrap items-center gap-4"><button className={buttonClass()} disabled={pending || missing > 0}>{pending ? "Enviando…" : "Enviar respuestas"}</button>{missing > 0 && <span className="text-soft">{missing === 1 ? "Falta 1 pregunta" : `Faltan ${missing} preguntas`}</span>}</div>
      )}
      <p className="mt-4 text-sm text-soft">¿Dudas con una pregunta? Usa <a className="link" href="#panel-preguntas">las preguntas de la clase</a>.</p>
    </form>
  );
}

/** Reglas de estudio sin acceso a datos. */
export type CountedLesson = { id: string; isRequired: boolean };

/** Lo que cuenta para terminar: las obligatorias o, si no hay ninguna, todas las visibles. */
export function counted<T extends CountedLesson>(visible: T[]): T[] {
  const required = visible.filter((l) => l.isRequired);
  return required.length ? required : visible;
}

export function progressOf(visible: CountedLesson[], done: ReadonlySet<string>) {
  const goal = counted(visible);
  const count = goal.filter((l) => done.has(l.id)).length;
  // Se redondea hacia abajo: 100 % significa terminado de verdad.
  return { done: count, total: goal.length, pct: goal.length ? Math.floor((count / goal.length) * 100) : 0, complete: goal.length > 0 && count === goal.length };
}

/** Clase por la que seguir: la última abierta si falta terminarla; si no, la primera pendiente. */
export function resumeLesson<T extends { id: string }>(visible: T[], done: ReadonlySet<string>, lastId: string | null): T | undefined {
  const last = visible.find((l) => l.id === lastId);
  if (last && !done.has(last.id)) return last;
  return visible.find((l) => !done.has(l.id)) ?? last ?? visible[0];
}

export type QuizQuestion = { id: string; text: string; explanation: string; options: { id: string; text: string; isCorrect: boolean }[] };
export type GradedQuestion = { text: string; explanation: string; correct: boolean; options: { text: string; isCorrect: boolean; chosen: boolean }[] };

/** Una pregunta vale solo si se marcan exactamente las respuestas correctas. */
export function grade(questions: QuizQuestion[], answers: Record<string, string[]>, passPct: number) {
  const graded: GradedQuestion[] = questions.map((q) => {
    const chosen = new Set(answers[q.id] ?? []);
    return {
      text: q.text, explanation: q.explanation,
      correct: q.options.every((o) => o.isCorrect === chosen.has(o.id)),
      options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, chosen: chosen.has(o.id) })),
    };
  });
  const right = graded.filter((q) => q.correct).length;
  return { graded, right, scorePct: Math.floor((right / questions.length) * 100), passed: right * 100 >= passPct * questions.length };
}

export const attemptsLeft = (max: number | null, extra: number, used: number) => (max === null ? null : Math.max(0, max + extra - used));

export const MAX_PING = 60;
/** Segundos que se acreditan: nunca más que el tiempo real transcurrido, aunque haya varias pestañas. */
export function creditSeconds(claimed: number, last: Date | null, now: Date) {
  const elapsed = last ? Math.floor((now.getTime() - last.getTime()) / 1000) : 30;
  return Math.max(0, Math.min(claimed, MAX_PING, elapsed));
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return formatCode([...bytes].map((b) => ALPHABET[b % 32]).join(""));
}
const formatCode = (s: string) => s.match(/.{1,4}/g)?.join("-") ?? "";
/** Acepta el código en minúsculas, con espacios o sin guiones. */
export const normalizeCode = (raw: string) => formatCode(raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12));

export const clock = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = String(Math.floor(sec % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
};

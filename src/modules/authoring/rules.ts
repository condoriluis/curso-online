/** Reglas del editor sin acceso a datos. Las usan el servidor y la lista de requisitos. */
export const LIMITS = { modules: 60, lessonsPerModule: 100, questions: 100, options: 8, instructors: 5 };

export type LessonShape = {
  title: string;
  type: "VIDEO" | "TEXT" | "FILE" | "QUIZ";
  content: string;
  isVisible: boolean;
  videoId: string | null;
  resourceCount: number;
  questionCount: number;
};

export type CourseShape = {
  subtitle: string;
  description: string;
  outcomes: string[];
  modules: { title: string; lessons: LessonShape[] }[];
};

/** Qué le falta a una clase para poder mostrarse; null si está completa. */
export function lessonProblem(l: LessonShape): string | null {
  if (l.type === "VIDEO" && !l.videoId) return "falta subir el video";
  if (l.type === "TEXT" && !l.content.trim()) return "falta el texto";
  if (l.type === "FILE" && !l.resourceCount) return "falta adjuntar un archivo";
  if (l.type === "QUIZ" && !l.questionCount) return "faltan las preguntas";
  return null;
}

export type Requirement = { label: string; ok: boolean; tab: "" | "/temario"; detail?: string };

export function requirements(c: CourseShape): Requirement[] {
  const visible = c.modules.flatMap((m) => m.lessons).filter((l) => l.isVisible);
  const incomplete = visible.flatMap((l) => {
    const problem = lessonProblem(l);
    return problem ? [`${l.title}: ${problem}`] : [];
  });
  return [
    { label: "Subtítulo de 20 caracteres o más", ok: c.subtitle.trim().length >= 20, tab: "" },
    { label: "Descripción de 80 caracteres o más", ok: c.description.trim().length >= 80, tab: "" },
    { label: "Al menos dos resultados de aprendizaje", ok: c.outcomes.length >= 2, tab: "" },
    { label: "Al menos una clase visible", ok: visible.length > 0, tab: "/temario" },
    { label: "Todas las clases visibles están completas", ok: incomplete.length === 0, tab: "/temario", detail: incomplete.slice(0, 5).join("; ") || undefined },
  ];
}

export const isReady = (c: CourseShape) => requirements(c).every((r) => r.ok);

export type Status = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "RETURNED" | "ARCHIVED";
const transitions: Record<Status, Status[]> = {
  DRAFT: ["IN_REVIEW"],
  RETURNED: ["IN_REVIEW"],
  IN_REVIEW: ["PUBLISHED", "RETURNED", "DRAFT"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: ["PUBLISHED"],
};
export const canMove = (from: Status, to: Status) => transitions[from].includes(to);

/** Un curso ya aprobado cambia título y precio solo tras una revisión. */
export const isApproved = (s: Status) => s === "PUBLISHED" || s === "ARCHIVED";

/** El nuevo orden debe tener exactamente los mismos módulos y clases. */
export function sameStructure(current: { id: string; lessons: { id: string }[] }[], next: { id: string; lessons: string[] }[]) {
  const key = (ids: string[]) => [...ids].sort().join();
  return (
    key(current.map((m) => m.id)) === key(next.map((m) => m.id)) &&
    key(current.flatMap((m) => m.lessons.map((l) => l.id))) === key(next.flatMap((m) => m.lessons))
  );
}

/* Orden del temario */
type Tree<L extends { id: string }> = { id: string; lessons: L[] }[];

/** Coloca una clase en un módulo, en la posición indicada tras quitarla de donde estaba. */
export function placeLesson<L extends { id: string }, M extends { id: string; lessons: L[] }>(tree: M[], lessonId: string, moduleId: string, index: number): M[] {
  const lesson = tree.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  if (!lesson || !tree.some((m) => m.id === moduleId)) return tree;
  return tree.map((m) => {
    const lessons = m.lessons.filter((l) => l.id !== lessonId);
    if (m.id === moduleId) lessons.splice(Math.max(0, Math.min(index, lessons.length)), 0, lesson);
    return { ...m, lessons };
  });
}

/** Sube o baja una clase; en el borde pasa al módulo vecino. */
export function stepLesson<L extends { id: string }, M extends { id: string; lessons: L[] }>(tree: M[], lessonId: string, step: 1 | -1): M[] {
  const m = tree.findIndex((x) => x.lessons.some((l) => l.id === lessonId));
  if (m < 0) return tree;
  const next = tree[m]!.lessons.findIndex((l) => l.id === lessonId) + step;
  if (next >= 0 && next < tree[m]!.lessons.length) return placeLesson(tree, lessonId, tree[m]!.id, next);
  const neighbor = tree[m + step];
  return neighbor ? placeLesson(tree, lessonId, neighbor.id, step === 1 ? 0 : neighbor.lessons.length) : tree;
}

export function placeModule<M extends { id: string }>(tree: M[], moduleId: string, index: number): M[] {
  const found = tree.find((m) => m.id === moduleId);
  if (!found) return tree;
  const rest = tree.filter((m) => m.id !== moduleId);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, found);
  return rest;
}

export const orderOf = (tree: Tree<{ id: string }>) => tree.map((m) => ({ id: m.id, lessons: m.lessons.map((l) => l.id) }));

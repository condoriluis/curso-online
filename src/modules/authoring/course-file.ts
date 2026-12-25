import { courseFile } from "./schemas";

/**
 * Lee un curso escrito en archivos: `curso.json` con la ficha y un `.md` por módulo.
 *
 *   # Título del módulo
 *   ::: clase Título | 12 | muestra
 *   Texto de la clase…
 *   ::: cuestionario Título | 10 | opcional
 *   ? Pregunta
 *   + Respuesta correcta
 *   - Respuesta incorrecta
 *   > Explicación
 */
export class FileError extends Error {}

export function parseModule(name: string, source: string) {
  const [head, ...blocks] = source.replace(/\r/g, "").split(/^::: +(?=(?:clase|cuestionario) )/m);
  const title = /^# +(.+)$/m.exec(head!)?.[1];
  if (!title) throw new FileError(`${name}: falta el título del módulo, por ejemplo “# Primeros pasos”.`);
  return {
    title,
    lessons: blocks.map((block) => {
      const end = block.indexOf("\n") < 0 ? block.length : block.indexOf("\n");
      const [heading, minutes, ...marks] = block.slice(0, end).split("|").map((x) => x.trim());
      const isQuiz = heading!.startsWith("cuestionario ");
      const lesson = heading!.replace(/^\S+ +/, "");
      const unknown = marks.find((m) => m !== "muestra" && m !== "opcional");
      if (unknown !== undefined) throw new FileError(`${name}, “${lesson}”: no se reconoce la marca “${unknown}”.`);
      const body = block.slice(end).trim();
      return {
        type: isQuiz ? ("QUIZ" as const) : ("TEXT" as const),
        title: lesson,
        content: isQuiz ? "" : body,
        minutes: Number(minutes || NaN),
        isPreview: marks.includes("muestra"),
        isRequired: !marks.includes("opcional"),
        isVisible: true,
        questions: isQuiz ? parseQuestions(`${name}, “${lesson}”`, body) : [],
      };
    }),
  };
}

function parseQuestions(where: string, body: string) {
  const questions: { text: string; explanation: string; options: { text: string; isCorrect: boolean }[] }[] = [];
  for (const line of body.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const mark = line[0]!, text = line.slice(1).trim(), current = questions.at(-1);
    if (mark === "?") questions.push({ text, explanation: "", options: [] });
    else if (current && (mark === "+" || mark === "-")) current.options.push({ text, isCorrect: mark === "+" });
    else if (current && mark === ">") current.explanation = text;
    else throw new FileError(`${where}: esta línea no empieza con ?, +, - o >: “${line.slice(0, 60)}”.`);
  }
  return questions;
}

/** Une la ficha y los módulos, y los valida con las mismas reglas del editor. */
export function parseCourse(sheet: string, modules: { name: string; source: string }[]) {
  let data: object;
  try { data = JSON.parse(sheet) as object; } catch { throw new FileError("curso.json no es un JSON válido."); }
  const parsed = courseFile.safeParse({ ...data, modules: modules.map((m) => parseModule(m.name, m.source)) });
  if (parsed.success) return parsed.data;
  const { path, message } = parsed.error.issues[0]!;
  throw new FileError(`${path.map((p) => (typeof p === "number" ? p + 1 : String(p))).join(" › ")}: ${message}`);
}

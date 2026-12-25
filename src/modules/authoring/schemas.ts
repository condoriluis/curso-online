import { z } from "zod";
import { LIMITS } from "./rules";

const text = (max: number) => z.string().trim().max(max, `Usa como máximo ${max} caracteres.`);
const list = z.array(text(160)).max(20, "Usa como máximo 20 líneas.").transform((a) => a.filter(Boolean));
const title = text(120).min(3, "Escribe un título de al menos 3 caracteres.");
export const id = z.string().min(1).max(64);

export const newCourse = z.object({ title, categoryId: id });
export const details = z.object({
  title,
  subtitle: text(180),
  description: text(8000),
  categoryId: z.string().min(1, "Elige una categoría.").max(64),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  demoUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Escribe un enlace completo, con https://" })]).transform((v) => v || null),
  outcomes: list,
  requirements: list,
});
export const price = z.object({
  price: z
    .string()
    .trim()
    .regex(/^\d{1,4}([.,]\d{1,2})?$/, "Escribe un monto entre 0 y 9999, por ejemplo 25 o 25,50.")
    .transform((v) => Math.round(Number(v.replace(",", ".")) * 100)),
  inSubscription: z.boolean(),
});
export const moduleTitle = title;
export const newLesson = z.object({ type: z.enum(["VIDEO", "TEXT", "FILE", "QUIZ"]), title });
export const lesson = z.object({
  title,
  content: text(30000),
  minutes: z.number({ error: "Escribe un número." }).min(0, "Usa 0 o más.").max(1000, "Usa como máximo 1000 minutos."),
  isPreview: z.boolean(),
  isRequired: z.boolean(),
  isVisible: z.boolean(),
});
export const order = z.array(z.object({ id, lessons: z.array(id).max(LIMITS.lessonsPerModule) })).max(LIMITS.modules);
export const quiz = z.object({
  passPct: z.number({ error: "Escribe un número." }).int().min(1, "Usa un valor de 1 a 100.").max(100, "Usa un valor de 1 a 100."),
  maxAttempts: z.number().int().min(1, "Usa 1 o más.").max(50, "Usa como máximo 50.").nullable(),
  shuffle: z.boolean(),
  questions: z
    .array(
      z
        .object({
          text: text(500).min(3, "Escribe la pregunta."),
          explanation: text(1000),
          options: z.array(z.object({ text: text(300).min(1, "Completa todas las respuestas."), isCorrect: z.boolean() })).min(2, "Agrega al menos dos respuestas.").max(LIMITS.options),
        })
        .refine((q) => q.options.some((o) => o.isCorrect), { path: ["options"], message: "Marca al menos una respuesta correcta." })
        .refine((q) => q.options.some((o) => !o.isCorrect), { path: ["options"], message: "Deja al menos una respuesta incorrecta." }),
    )
    .max(LIMITS.questions),
});
/** Un curso completo escrito en archivos. Sus videos y adjuntos se suben después, desde el editor. */
export const courseFile = details.omit({ categoryId: true, demoUrl: true }).extend({
  category: text(80).min(1, "Escribe la categoría."),
  price: price.shape.price,
  modules: z.array(z.object({
    title,
    lessons: z.array(lesson.extend({ type: z.enum(["TEXT", "QUIZ"]), questions: quiz.shape.questions })).min(1, "El módulo no tiene clases.").max(LIMITS.lessonsPerModule),
  })).min(1, "Agrega al menos un módulo.").max(LIMITS.modules),
});
export const invitation = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Escribe un correo válido.")),
  sharePct: z.number({ error: "Escribe un número." }).int("Usa un número entero.").min(0, "Usa 0 o más.").max(99, "Usa como máximo 99."),
});
export const decision = z.object({ reviewId: id, approve: z.boolean(), comments: text(4000) });
export const profile = z.object({
  headline: text(120).min(5, "Escribe al menos 5 caracteres."),
  bio: text(2000),
  website: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Escribe un enlace completo, con https://" })]).transform((v) => v || null),
});

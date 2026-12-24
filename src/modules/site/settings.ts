import { z } from "zod";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { DEFAULT_COLOR } from "./color";

const text = (max: number) => z.string().trim().max(max, `Usa como máximo ${max} caracteres.`);
const link = z.union([z.literal(""), z.url({ protocol: /^https$/, error: "Escribe un enlace completo, con https://" })]);
export const networks = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", linkedin: "LinkedIn" } as const;
const network = link.default("");

export const siteSettings = z.object({
  name: text(40).min(2, "Escribe el nombre.").default("Curso Online"),
  description: text(160).default("Cursos en español para aprender con proyectos, a tu ritmo y con instructores que responden."),
  color: z.string().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Elige un color.").default(DEFAULT_COLOR),
  logoId: z.string().max(64).nullable().default(null),
  email: z.union([z.literal(""), z.email("Escribe un correo válido.")]).default(""),
  whatsapp: z.string().trim().transform((v) => v.replace(/[\s()+-]/g, "")).pipe(z.string().regex(/^(\d{8,15})?$/, "Escribe el número con el código del país, por ejemplo 591 70000000.")).default(""),
  address: text(200).default(""),
  facebook: network, instagram: network, tiktok: network, youtube: network, linkedin: network,
  heroTitle: text(80).min(5, "Escribe el título.").default("Aprende haciendo algo que puedas mostrar"),
  heroText: text(240).default("Cada curso es un proyecto completo. Mira el temario, prueba una clase y avanza a tu ritmo."),
  faqs: z.array(z.object({ q: text(150).min(5, "Escribe la pregunta."), a: text(1000).min(5, "Escribe la respuesta.") })).max(20, "Usa como máximo 20 preguntas.").default([
    { q: "¿Necesito experiencia previa?", a: "Depende del curso. Cada ficha indica el nivel y qué conviene saber antes de empezar." },
    { q: "¿Puedo ver algo antes de decidir?", a: "Sí. Los cursos tienen una clase de muestra que puedes leer sin crear una cuenta." },
    { q: "¿Puedo estudiar desde el teléfono?", a: "Sí. Todo el sitio funciona en teléfono, tableta y computadora." },
    { q: "¿Cómo pago?", a: "En bolivianos, con QR o transferencia desde tu banco. Envías el comprobante y te damos acceso cuando confirmamos el pago." },
    { q: "¿Puedo enseñar aquí?", a: "Sí. Envía una solicitud con tu tema y experiencia; revisamos cada una antes de abrir el panel de instructor." },
  ]),
});
export type Site = z.infer<typeof siteSettings>;
/** Lo que se edita junto en cada formulario. */
export const brandForm = siteSettings.pick({ name: true, description: true, color: true });
export const contactForm = siteSettings.pick({ email: true, whatsapp: true, address: true, facebook: true, instagram: true, tiktok: true, youtube: true, linkedin: true });
export const homeForm = siteSettings.pick({ heroTitle: true, heroText: true, faqs: true });

export async function getSite(db: PrismaClient | Prisma.TransactionClient): Promise<Site> {
  return siteSettings.parse((await db.setting.findUnique({ where: { key: "site" } }))?.value ?? {});
}
export const whatsappUrl = (number: string, message = "") => `https://wa.me/${number}${message && `?text=${encodeURIComponent(message)}`}`;

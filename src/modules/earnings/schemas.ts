import { z } from "zod";
import { amount } from "@/modules/sales/schemas";

const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `Usa como máximo ${max} caracteres.`);
export const account = z.object({
  bank: text(2, 80, "Escribe el banco."),
  number: z.string().trim().regex(/^[\dA-Za-z -]{4,40}$/, "Escribe el número de cuenta."),
  holder: text(3, 120, "Escribe el nombre del titular."),
  taxId: z.string().trim().regex(/^[\dA-Za-z-]{4,20}$/, "Escribe el CI o NIT del titular."),
});
export type Account = z.infer<typeof account>;
export { amount };
export const note = text(5, 300, "Explica el motivo en al menos 5 caracteres.");
export const comments = text(0, 300, "");
export const commission = z.union([z.literal("").transform(() => null), z.coerce.number({ error: "Escribe un número." }).int("Usa un número entero.").min(0, "Usa un valor de 0 a 100.").max(100, "Usa un valor de 0 a 100.")]);

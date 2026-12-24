import { z } from "zod";
import { id } from "@/modules/authoring/schemas";
import { salesSettings } from "./settings";

const text = (max: number) => z.string().trim().max(max, `Usa como máximo ${max} caracteres.`);
/** Convierte "150" o "150,50" en centavos. */
export const amount = z.string().trim().regex(/^\d{1,5}([.,]\d{1,2})?$/, "Escribe un monto, por ejemplo 150 o 150,50.").transform((v) => Math.round(Number(v.replace(",", ".")) * 100)).refine((v) => v > 0, "Escribe un monto mayor que 0.");
const count = (max: number) => z.coerce.number({ error: "Escribe un número." }).int("Usa un número entero.").min(1, "Usa 1 o más.").max(max, `Usa como máximo ${max}.`);
/** Los días se cuentan en hora de Bolivia. */
const day = (time: string) => z.union([z.literal(""), z.iso.date("Elige una fecha.")]).transform((v) => (v ? new Date(`${v}T${time}-04:00`) : null));

export const checkout = z.object({ planId: id.nullable(), code: text(30) });
export const newOrder = checkout.extend({
  expectedTotal: z.number().int().min(0),
  billingName: text(120),
  billingTaxId: z.string().trim().regex(/^[\dA-Za-z-]{0,20}$/, "Usa solo números, letras y guiones."),
  accepted: z.literal(true, "Acepta la política de reembolso para continuar."),
});
export const comments = text(500);
export const refundReason = text(1000).min(5, "Cuéntanos el motivo.");
export const plan = z.object({ name: text(40).min(2, "Escribe un nombre."), description: text(200), months: count(24), price: amount, active: z.boolean() });
export const coupon = z
  .object({
    code: z.string().trim().regex(/^[A-Za-z0-9-]{3,30}$/, "Usa de 3 a 30 letras, números o guiones."),
    type: z.enum(["PERCENT", "AMOUNT"]), value: z.string(), startsAt: day("00:00:00"), endsAt: day("23:59:59"),
    maxUses: z.union([z.literal("").transform(() => null), count(100_000)]), perUser: count(100), courseIds: z.array(id).max(200), forPlans: z.boolean(),
  })
  .transform((c, ctx) => {
    const value = c.type === "PERCENT" ? count(100).safeParse(c.value || "x") : amount.safeParse(c.value);
    if (value.success) return { ...c, value: value.data };
    ctx.addIssue({ code: "custom", path: ["value"], message: c.type === "PERCENT" ? "Escribe un porcentaje de 1 a 100." : value.error.issues[0]!.message });
    return z.NEVER;
  });
export const settings = salesSettings.omit({ qrId: true });
export const gatewayEvent = z.object({ eventId: z.string().min(1).max(100), number: z.string().max(20), amount: z.number().int().positive(), currency: z.string().length(3), reference: z.string().min(1).max(100) });

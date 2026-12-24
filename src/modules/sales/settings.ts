import { z } from "zod";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";

export const CURRENCY = "BOB";
const text = (max: number) => z.string().trim().max(max, `Usa como máximo ${max} caracteres.`);
const int = (min: number, max: number) => z.number({ error: "Escribe un número." }).int("Usa un número entero.").min(min, `Usa un valor de ${min} a ${max}.`).max(max, `Usa un valor de ${min} a ${max}.`);

export const salesSettings = z.object({
  qrId: z.string().max(64).nullable().default(null),
  bank: text(80).default(""),
  accountHolder: text(120).default(""),
  accountNumber: text(40).default(""),
  accountTaxId: text(20).default(""),
  instructions: text(500).default(""),
  orderHours: int(1, 240).default(48),
  commissionPct: int(0, 100).default(30),
  refundDays: int(0, 90).default(7),
  refundMaxPct: int(1, 100).default(20),
  payoutMin: int(1, 100_000).default(350),
  sellCourses: z.boolean().default(true),
  graceDays: int(0, 30).default(3),
});
export type SalesSettings = z.infer<typeof salesSettings>;

export async function getSettings(db: PrismaClient | Prisma.TransactionClient): Promise<SalesSettings> {
  const row = await db.setting.findUnique({ where: { key: "sales" } });
  return salesSettings.parse(row?.value ?? {});
}
/** Sin un medio de cobro no se puede vender: nadie sabría dónde pagar. */
export const canSell = (s: SalesSettings) => Boolean(s.qrId || (s.bank && s.accountNumber && s.accountHolder));

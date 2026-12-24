/** Reglas de venta sin acceso a datos. Los montos van en centavos. */
import { randomInt } from "node:crypto";

export type Line = { courseId: string | null; planId: string | null; title: string; price: number; discount: number };
export type CouponRule = { type: "PERCENT" | "AMOUNT"; value: number; courseIds: string[]; forPlans: boolean };

const covers = (c: CouponRule, l: Line) => (l.planId ? c.forPlans : c.courseIds.length === 0 || c.courseIds.includes(l.courseId!));

/** Reparte el descuento entre las líneas que cubre el cupón, sin perder ni inventar centavos. */
export function applyCoupon(lines: Line[], coupon: CouponRule): Line[] {
  const base = lines.filter((l) => covers(coupon, l)).reduce((s, l) => s + l.price, 0);
  let left = coupon.type === "PERCENT" ? Math.round((base * coupon.value) / 100) : Math.min(coupon.value, base);
  let pending = base;
  return lines.map((l) => {
    if (!covers(coupon, l) || !pending) return l;
    const discount = Math.round((left * l.price) / pending);
    left -= discount;
    pending -= l.price;
    return { ...l, discount };
  });
}

export const totals = (lines: Line[]) => {
  const subtotal = lines.reduce((s, l) => s + l.price, 0), discount = lines.reduce((s, l) => s + l.discount, 0);
  return { subtotal, discount, total: subtotal - discount };
};

export type Share = { userId: string; pct: number };
/** Lo que gana cada instructor. Los centavos sueltos quedan para el titular, que va primero. */
export function earnings(net: number, commissionPct: number, shares: Share[]) {
  const pool = Math.floor((net * (100 - commissionPct)) / 100);
  const parts = shares.map((s) => ({ userId: s.userId, amount: Math.floor((pool * s.pct) / 100) }));
  if (parts[0]) parts[0].amount += pool - parts.reduce((s, p) => s + p.amount, 0);
  return parts.filter((p) => p.amount > 0);
}

/** Suma meses de calendario: del 31 de enero se pasa al último día de febrero. */
export function addMonths(date: Date, months: number) {
  const d = new Date(date), day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
}

const DAY = 86_400_000;
export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);

type Sub = { currentPeriodEnd: Date; cancelledAt: Date | null };
export function subscriptionState(sub: Sub | null | undefined, graceDays: number, now = new Date()): "ACTIVE" | "CANCELLED" | "GRACE" | "ENDED" | null {
  if (!sub) return null;
  if (now < sub.currentPeriodEnd) return sub.cancelledAt ? "CANCELLED" : "ACTIVE";
  return !sub.cancelledAt && now < addDays(sub.currentPeriodEnd, graceDays) ? "GRACE" : "ENDED";
}
export const isSubscribed = (sub: Sub | null | undefined, graceDays: number, now = new Date()) => !["ENDED", null].includes(subscriptionState(sub, graceDays, now));

/** Sin letras ni números que se confundan al dictarlo o copiarlo en el banco. */
export const newOrderNumber = () => `P-${Array.from({ length: 8 }, () => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[randomInt(32)]).join("")}`;
export const normalizeCoupon = (code: string) => code.trim().toUpperCase();

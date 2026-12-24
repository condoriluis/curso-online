"use server";
import { z } from "zod";
import { id } from "@/modules/authoring/schemas";
import { RuleError } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { run } from "@/modules/run";
import { deliver } from "./mails";
import * as S from "./schemas";
import * as service from "./service";

const number = z.string().min(3).max(20);
const none = z.null();

/** Frena a quien prueba códigos al azar. Se cuenta por proceso: basta para que no sea práctico. */
const tries = new Map<string, { n: number; until: number }>();
function limitCoupons(userId: string) {
  const now = Date.now(), t = tries.get(userId);
  if (tries.size > 5000) for (const [k, v] of tries) if (v.until < now) tries.delete(k);
  if (!t || t.until < now) tries.set(userId, { n: 1, until: now + 10 * 60_000 });
  else if (++t.n > 20) throw new RuleError("Probaste muchos cupones. Espera unos minutos.", "code");
}

export const addToCart = async (course: string) => run(id, course, (u, c) => service.addToCart(db, u, c));
export const removeFromCart = async (course: string) => run(id, course, async (u, c) => { await service.removeFromCart(db, u, c); });
export const applyCode = async (planId: string | null, code: string) =>
  run(S.checkout, { planId, code }, async (u, x) => {
    if (x.code) limitCoupons(u.id);
    const { subtotal, discount, total, lines } = await service.quote(db, u, x);
    return { subtotal, discount, total, discounts: lines.map((l) => l.discount) };
  });
export const createOrder = async (input: unknown) =>
  run(S.newOrder, input, async (u, x) => {
    if (x.code) limitCoupons(u.id);
    const { number: created, posts } = await service.createOrder(db, u, x);
    await deliver(posts);
    return created;
  });
export const cancelOrder = async (order: string) => run(number, order, (u, n) => service.cancelOrder(db, u, n));
export const requestRefund = async (item: string, reason: string) => run(z.object({ item: id, reason: S.refundReason }), { item, reason }, (u, x) => service.requestRefund(db, u, x.item, x.reason));
export const setSubscriptionCancelled = async (cancelled: boolean) => run(z.boolean(), cancelled, (u, c) => service.setSubscriptionCancelled(db, u, c));

export const reviewPayment = async (payment: string, approve: boolean, comments: string) =>
  run(z.object({ payment: id, approve: z.boolean(), comments: S.comments }), { payment, approve, comments }, async (u, x) => { await deliver(await service.reviewPayment(db, u, x.payment, x.approve, x.comments)); });
export const decideRefund = async (refund: string, approve: boolean, comments: string) =>
  run(z.object({ refund: id, approve: z.boolean(), comments: S.comments }), { refund, approve, comments }, async (u, x) => { await deliver(await service.decideRefund(db, u, x.refund, x.approve, x.comments)); });
export const refundItem = async (item: string, reason: string, comments: string) =>
  run(z.object({ item: id, reason: S.refundReason, comments: S.comments }), { item, reason, comments }, async (u, x) => { await deliver(await service.refundItem(db, u, x.item, x.reason, x.comments)); });
export const savePlan = async (plan: string | null, input: unknown) => run(z.object({ plan: id.nullable(), d: S.plan }), { plan, d: input }, (u, x) => service.savePlan(db, u, x.plan, x.d));
export const createCoupon = async (input: unknown) => run(S.coupon, input, (u, x) => service.createCoupon(db, u, x));
export const setCouponActive = async (coupon: string, active: boolean) => run(z.object({ coupon: id, active: z.boolean() }), { coupon, active }, (u, x) => service.setCouponActive(db, u, x.coupon, x.active));
export const updateSettings = async (input: unknown) => run(S.settings, input, (u, x) => service.updateSettings(db, u, x));
export const removeQr = async () => run(none, null, (u) => service.setPaymentQr(db, u, null));

"use server";
import { z } from "zod";
import { id } from "@/modules/authoring/schemas";
import { db } from "@/modules/db";
import { run } from "@/modules/run";
import { deliver } from "@/modules/sales/mails";
import * as S from "./schemas";
import * as service from "./service";

export const savePayoutAccount = async (input: unknown) => run(S.account, input, async (u, x) => { await deliver(await service.savePayoutAccount(db, u, x)); });
export const requestPayout = async (amount: string) => run(z.object({ amount: S.amount }), { amount }, (u, x) => service.requestPayout(db, u, x.amount));
export const cancelPayout = async (payout: string) => run(id, payout, (u, p) => service.cancelPayout(db, u, p));
export const startPayout = async (payout: string) => run(id, payout, (u, p) => service.startPayout(db, u, p));
export const resolvePayout = async (payout: string, paid: boolean, comments: string) =>
  run(z.object({ payout: id, paid: z.boolean(), comments: S.comments }), { payout, paid, comments }, async (u, x) => { await deliver(await service.resolvePayout(db, u, x.payout, x.paid, x.comments)); });
export const adjust = async (user: string, input: unknown) =>
  run(z.object({ user: id, sign: z.enum(["1", "-1"]), amount: S.amount, note: S.note }), { user, ...(input as object) }, (u, x) => service.adjust(db, u, x.user, x.amount * Number(x.sign), x.note));
export const setCommission = async (user: string, pct: string) => run(z.object({ user: id, commissionPct: S.commission }), { user, commissionPct: pct }, (u, x) => service.setCommission(db, u, x.user, x.commissionPct));

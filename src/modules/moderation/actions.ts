"use server";
import { z } from "zod";
import { id } from "@/modules/authoring/schemas";
import { db } from "@/modules/db";
import { run } from "@/modules/run";
import * as service from "./service";

const target = z.object({ type: z.enum(["RATING", "THREAD", "REPLY"]), target: id });
export const report = async (type: string, targetId: string, reason: string) =>
  run(target.extend({ reason: z.string().trim().min(5, "Cuéntanos qué ocurre.").max(500, "Usa como máximo 500 caracteres.") }), { type, target: targetId, reason }, (u, x) => service.report(db, u, x.type, x.target, x.reason));
export const moderate = async (type: string, targetId: string, hide: boolean) => run(target.extend({ hide: z.boolean() }), { type, target: targetId, hide }, (u, x) => service.moderate(db, u, x.type, x.target, x.hide));

"use server";
import { z } from "zod";
import { env } from "@/env";
import { db } from "@/modules/db";
import { sendMails } from "@/modules/notices";
import { run } from "@/modules/run";
import * as service from "./service";

const id = z.string().min(1).max(64);
const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `Usa como máximo ${max} caracteres.`);
const post = text(2, 5000, "Escribe tu mensaje.");

async function mailCertificate(email: string, issued: service.Issued) {
  if (issued) await sendMails([{ to: email, subject: `Completaste “${issued.courseTitle}”`, text: "Tu certificado está listo. Puedes descargarlo o compartir el enlace para que cualquiera lo verifique.", url: `${env().APP_URL}/certificados/${issued.code}`, action: "Ver certificado" }]);
}

export const enroll = async (course: string) => run(id, course, (u, c) => service.enrollFree(db, u, c));
export const setLessonDone = async (lesson: string, done: boolean) => run(z.object({ lesson: id, done: z.boolean() }), { lesson, done }, async (u, x) => { const issued = await service.setLessonDone(db, u, x.lesson, x.done); await mailCertificate(u.email, issued); return issued; });
export const claimCertificate = async (course: string) => run(id, course, async (u, c) => { const issued = await service.claimCertificate(db, u, c); await mailCertificate(u.email, issued); return issued; });
export const submitQuiz = async (lesson: string, answers: Record<string, string[]>) =>
  run(z.object({ lesson: id, answers: z.record(id, z.array(id).max(8)) }), { lesson, answers }, async (u, x) => { const r = await service.submitQuiz(db, u, x.lesson, x.answers); await mailCertificate(u.email, r.issued); return r; });
export const grantAttempt = async (lesson: string, user: string) => run(z.object({ lesson: id, user: id }), { lesson, user }, (u, x) => service.grantAttempt(db, u, x.lesson, x.user));

const noteBody = text(1, 3000, "Escribe la nota.");
export const addNote = async (lesson: string, body: string, atSec: number | null) => run(z.object({ lesson: id, body: noteBody, atSec: z.number().int().min(0).max(100_000).nullable() }), { lesson, body, atSec }, (u, x) => service.addNote(db, u, x.lesson, x.body, x.atSec));
export const saveNote = async (note: string, body: string) => run(z.object({ note: id, body: noteBody }), { note, body }, (u, x) => service.editNote(db, u, x.note, x.body));
export const deleteNote = async (note: string) => run(id, note, (u, n) => service.editNote(db, u, n, null));

export const ask = async (lesson: string, title: string, body: string) =>
  run(z.object({ lesson: id, title: text(5, 150, "Resume tu pregunta en al menos 5 caracteres."), body: post }), { lesson, title, body }, async (u, x) => {
    const r = await service.ask(db, u, x.lesson, x.title, x.body);
    await sendMails(r.emails.map((to) => ({ to, subject: `Nueva pregunta en “${r.lesson}”`, text: `${u.name} preguntó: ${x.title}`, url: env().APP_URL + r.href, action: "Responder" })));
  });
export const reply = async (thread: string, body: string) =>
  run(z.object({ thread: id, body: post }), { thread, body }, async (u, x) => {
    const r = await service.answer(db, u, x.thread, x.body);
    await sendMails(r.emails.map((to) => ({ to, subject: `Nueva respuesta en “${r.title}”`, text: `${u.name} respondió: ${x.body.slice(0, 500)}`, url: env().APP_URL + r.href, action: "Ver respuesta" })));
  });
export const changeThread = async (thread: string, change: service.ThreadChange) => run(z.object({ thread: id, change: z.enum(["resolve", "reopen", "hide", "show", "delete"]) }), { thread, change }, (u, x) => service.changeThread(db, u, x.thread, x.change));
export const changeReply = async (replyId: string, change: "hide" | "show" | "delete") => run(z.object({ reply: id, change: z.enum(["hide", "show", "delete"]) }), { reply: replyId, change }, (u, x) => service.changeReply(db, u, x.reply, x.change));

export const saveRating = async (course: string, input: { stars: number; comment: string }) =>
  run(z.object({ course: id, stars: z.number({ error: "Elige de 1 a 5 estrellas." }).int().min(1, "Elige de 1 a 5 estrellas.").max(5), comment: text(10, 1000, "Cuenta tu experiencia en al menos 10 caracteres.") }), { course, ...input }, (u, { course: c, ...x }) => service.saveRating(db, u, c, x));
export const deleteRating = async (course: string) => run(id, course, (u, c) => service.saveRating(db, u, c, null));

export const grantCourse = async (user: string, courseId: string) => run(z.object({ user: id, courseId: z.string().min(1, "Elige un curso.").max(64) }), { user, courseId }, (u, x) => service.enrollManually(db, u, x.user, x.courseId));
export const revokeCourse = async (enrollment: string) => run(id, enrollment, (u, e) => service.revokeEnrollment(db, u, e));
export const setCertificateRevoked = async (certificate: string, revoked: boolean) => run(z.object({ certificate: id, revoked: z.boolean() }), { certificate, revoked }, (u, x) => service.setCertificateRevoked(db, u, x.certificate, x.revoked));

export const markNoticesRead = async () => run(z.null(), null, async (u) => { await db.notification.updateMany({ where: { userId: u.id, readAt: null }, data: { readAt: new Date() } }); });
export const setEmailNotices = async (on: boolean) => run(z.boolean(), on, async (u, emailNotices) => { await db.user.update({ where: { id: u.id }, data: { emailNotices } }); });

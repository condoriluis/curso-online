"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/modules/audit";
import { canApplyAsInstructor } from "@/modules/auth/policy";
import { requireAdmin, requireUser } from "@/modules/auth/session";
import { slugify } from "@/modules/catalog/filters";
import { db } from "@/modules/db";
import { failure, isUnique, parseForm, success, type FormState } from "@/modules/form";
import { sendMail } from "@/modules/mail";
import { env } from "@/env";

const application = z.object({
  topic: z.string().trim().min(5, "Escribe el tema con al menos 5 caracteres.").max(120, "Usa como máximo 120 caracteres."),
  motivation: z.string().trim().min(40, "Cuéntanos un poco más: al menos 40 caracteres.").max(2000, "Usa como máximo 2000 caracteres."),
  sampleUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Escribe un enlace completo, con https://" })]).transform((v) => v || null),
});

export async function applyAsInstructor(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser("/ensenar");
  const { data, error } = parseForm(application, form);
  if (error) return error;
  const pending = await db.instructorApplication.count({ where: { userId: user.id, status: "PENDING" } });
  if (!canApplyAsInstructor(user, pending > 0)) return failure("Ya eres instructor o tienes una solicitud en revisión.");
  try {
    await db.instructorApplication.create({ data: { ...data, userId: user.id } });
  } catch (e) {
    if (isUnique(e)) return failure("Ya tienes una solicitud en revisión.");
    throw e;
  }
  revalidatePath("/ensenar");
  return success("Solicitud enviada. Te avisaremos por correo cuando la revisemos.");
}

const review = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().max(1000, "Usa como máximo 1000 caracteres."),
});

export async function reviewApplication(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("/admin/instructores");
  const { data, error } = parseForm(review, form);
  if (error) return error;
  if (data.decision === "REJECTED" && data.note.length < 10)
    return failure("Revisa los campos marcados.", { note: "Explica el motivo: la persona lo recibirá por correo." });

  const applicant = await db.$transaction(async (tx) => {
    // El estado en el filtro evita que dos administradores resuelvan la misma solicitud.
    const { count } = await tx.instructorApplication.updateMany({
      where: { id: data.id, status: "PENDING" },
      data: { status: data.decision, reviewNote: data.note || null, reviewedAt: new Date() },
    });
    if (!count) return null;
    const row = await tx.instructorApplication.findUniqueOrThrow({ where: { id: data.id }, include: { user: true } });
    if (data.decision === "APPROVED") {
      const base = slugify(row.user.name) || "instructor";
      const taken = await tx.instructorProfile.count({ where: { slug: base } });
      await tx.instructorProfile.upsert({
        where: { userId: row.userId },
        update: { status: "ACTIVE" },
        create: { userId: row.userId, slug: taken ? `${base}-${row.userId.slice(-6)}` : base, headline: row.topic, bio: "" },
      });
    }
    await audit(tx, { actorId: admin.id, action: `instructor.${data.decision.toLowerCase()}`, targetType: "User", targetId: row.userId, detail: { note: data.note } });
    return row.user;
  });
  if (!applicant) return failure("Otra persona ya resolvió esta solicitud. Actualiza la página.");

  const approved = data.decision === "APPROVED";
  revalidatePath("/admin/instructores");
  try {
    await sendMail({
      to: applicant.email,
      subject: approved ? "Ya puedes enseñar" : "Sobre tu solicitud para enseñar",
      text: approved ? "Aprobamos tu solicitud. Ya tienes acceso al panel de instructor." : `Por ahora no aprobamos tu solicitud. Motivo: ${data.note}`,
      url: `${env().APP_URL}${approved ? "/instructor" : "/ensenar"}`,
      action: approved ? "Abrir mi panel" : "Ver mi solicitud",
    });
  } catch (e) {
    console.error("No se pudo enviar el correo de la solicitud", e);
    return success("Decisión guardada, pero el correo no se pudo enviar.");
  }
  return success(approved ? "Solicitud aprobada." : "Solicitud rechazada.");
}

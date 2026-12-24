import type { PrismaClient } from "@/generated/prisma/client";
import { audit } from "@/modules/audit";
import { refresh, RuleError } from "@/modules/authoring/service";
import { DELETED_DOMAIN } from "@/modules/mail";

const FRESH_MS = 30 * 60_000;
export const DELETED_NAME = "Cuenta eliminada";

/** Quita los datos de la persona y conserva las ventas, sin su nombre ni su correo. Devuelve el correo que tenía. */
export async function deleteAccount(db: PrismaClient, userId: string, sessionId: string, email: string, now = new Date()) {
  return db.$transaction(async (tx) => {
    // El bloqueo impide pedir un retiro o pagar mientras se elimina.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, include: { instructor: true, courses: { include: { course: { select: { status: true } } } } } });
    if (user.deletedAt) throw new RuleError("Esta cuenta ya fue eliminada.");
    if (email.trim().toLowerCase() !== user.email.toLowerCase()) throw new RuleError("Escribe tu correo tal como aparece arriba.", "email");
    // Una sesión olvidada en otro equipo no debe bastar para eliminar la cuenta.
    const session = await tx.session.findUnique({ where: { id: sessionId } });
    if (session?.userId !== userId || now.getTime() - session.createdAt.getTime() > FRESH_MS) throw new RuleError("Por seguridad, cierra sesión, vuelve a ingresar y elimina la cuenta en los 30 minutos siguientes.");
    if (user.role === "ADMIN") throw new RuleError("Pide a otro administrador que te quite el permiso de administrar.");
    if (user.courses.some((c) => c.course.status !== "ARCHIVED")) throw new RuleError("Todavía enseñas en algún curso. Archívalo, elimínalo o deja de ser coinstructor.");
    const [{ _sum }, payout, inReview] = await Promise.all([
      tx.ledgerEntry.aggregate({ where: { userId }, _sum: { amount: true } }),
      tx.payout.count({ where: { userId, status: "REQUESTED" } }),
      tx.payment.count({ where: { status: "IN_REVIEW", order: { userId } } }),
    ]);
    if ((_sum.amount ?? 0) > 0 || payout) throw new RuleError("Tienes ganancias por cobrar. Retíralas primero o escríbenos si no llegas al mínimo.");
    if (inReview) throw new RuleError("Estamos revisando un comprobante tuyo. Espera la respuesta.");
    if (await tx.refund.count({ where: { status: "REQUESTED", item: { order: { userId } } } })) throw new RuleError("Tienes un reembolso en revisión. Espera la respuesta.");

    const mine = { where: { userId } };
    await tx.order.updateMany({ where: { userId, status: "PENDING" }, data: { status: "CANCELLED" } });
    await tx.subscription.updateMany({ where: { userId, cancelledAt: null }, data: { cancelledAt: now } });
    await tx.session.deleteMany(mine); await tx.account.deleteMany(mine); await tx.twoFactor.deleteMany(mine);
    await tx.verification.deleteMany({ where: { OR: [{ value: userId }, { identifier: { contains: user.email } }] } });
    await tx.note.deleteMany(mine); await tx.cartItem.deleteMany(mine); await tx.notification.deleteMany(mine); await tx.quizAttempt.deleteMany(mine);
    await tx.certificate.deleteMany(mine); await tx.instructorApplication.deleteMany(mine); await tx.courseInvitation.deleteMany(mine); await tx.payoutAccount.deleteMany(mine);
    if (user.instructor) await tx.instructorProfile.update({ where: { userId }, data: { status: "SUSPENDED", slug: `eliminada-${userId}`, headline: "", bio: "", website: null } });
    await tx.user.update({ where: { id: userId }, data: { name: DELETED_NAME, email: `${userId}${DELETED_DOMAIN}`, emailVerified: false, image: null, twoFactorEnabled: false, emailNotices: false, status: "SUSPENDED", deletedAt: now } });
    // El nombre forma parte del texto de búsqueda de sus cursos.
    for (const c of user.courses) await refresh(tx, c.courseId);
    await audit(tx, { actorId: userId, action: "user.delete", targetType: "User", targetId: userId });
    return user.email;
  });
}

/** Todo lo que la persona escribió, compró u obtuvo. No incluye claves ni datos de terceros. */
export async function personalData(db: PrismaClient, userId: string) {
  const course = { select: { title: true } }, lesson = { select: { title: true } };
  const u = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      name: true, email: true, createdAt: true, emailNotices: true,
      instructor: { select: { headline: true, bio: true, website: true } }, applications: { select: { topic: true, motivation: true, sampleUrl: true, status: true, createdAt: true } },
      sessions: { select: { createdAt: true, ipAddress: true, userAgent: true } },
      enrollments: { select: { course, source: true, status: true, createdAt: true } }, progress: { select: { lesson, completedAt: true } }, attempts: { select: { scorePct: true, passed: true, createdAt: true } },
      notes: { select: { lesson, body: true, createdAt: true } }, threads: { select: { title: true, body: true, createdAt: true } }, replies: { select: { body: true, createdAt: true } },
      ratings: { select: { course, stars: true, comment: true, createdAt: true } }, reports: { select: { reason: true, createdAt: true } },
      certificates: { select: { code: true, courseTitle: true, studentName: true, issuedAt: true } },
      orders: { select: { number: true, status: true, total: true, currency: true, billingName: true, billingTaxId: true, createdAt: true, paidAt: true, items: { select: { title: true, price: true, discount: true } }, payments: { select: { reference: true, status: true, createdAt: true } } } },
      subscription: { select: { currentPeriodEnd: true, cancelledAt: true } }, ledger: { select: { type: true, amount: true, currency: true, createdAt: true } }, payouts: { select: { amount: true, status: true, comments: true, createdAt: true } },
    },
  });
  return {
    generado: new Date(), nota: "Los montos están en centavos.", perfil: { nombre: u.name, correo: u.email, desde: u.createdAt, avisosPorCorreo: u.emailNotices }, instructor: u.instructor, solicitudesParaEnsenar: u.applications,
    sesiones: u.sessions, cursos: u.enrollments, avance: u.progress, intentosDeCuestionario: u.attempts, notas: u.notes, preguntas: u.threads, respuestas: u.replies, resenas: u.ratings, reportes: u.reports,
    certificados: u.certificates, pedidos: u.orders, suscripcion: u.subscription, ganancias: u.ledger, retiros: u.payouts,
  };
}

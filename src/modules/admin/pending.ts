import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { plural } from "@/modules/format";
import type { Post } from "@/modules/sales/service";

/** Todo lo que espera una decisión de administración. */
export async function pendingWork(db: PrismaClient | Prisma.TransactionClient) {
  const [receipts, refunds, payouts, applications, reviews, reports] = await Promise.all([
    db.order.count({ where: { payments: { some: { status: "IN_REVIEW" } } } }), db.refund.count({ where: { status: "REQUESTED" } }), db.payout.count({ where: { status: "REQUESTED" } }),
    db.instructorApplication.count({ where: { status: "PENDING" } }), db.courseReview.count({ where: { status: "PENDING" } }), db.report.count({ where: { status: "OPEN" } }),
  ]);
  return [
    { n: receipts, label: "Comprobantes de pago", href: "/admin/pedidos?ver=revisar" }, { n: refunds, label: "Solicitudes de reembolso", href: "/admin/pedidos?ver=reembolsos" },
    { n: payouts, label: "Retiros por pagar", href: "/admin/retiros" }, { n: applications, label: "Solicitudes de instructor", href: "/admin/instructores" },
    { n: reviews, label: "Cursos y cambios por revisar", href: "/admin/cursos?estado=revisar" }, { n: reports, label: "Reportes de contenido", href: "/admin/moderacion" },
  ];
}

/** Un correo por día, desde las 8:00 de Bolivia, solo si hay algo pendiente. */
export async function dailyDigest(db: PrismaClient, now = new Date()): Promise<Post[]> {
  const local = new Date(now.getTime() - 4 * 3600_000), today = local.toISOString().slice(0, 10);
  if (local.getUTCHours() < 8) return [];
  return db.$transaction(async (tx) => {
    await tx.setting.createMany({ data: { key: "digest", value: "" }, skipDuplicates: true });
    const { count } = await tx.setting.updateMany({ where: { key: "digest", value: { not: today } }, data: { value: today } });
    const work = (await pendingWork(tx)).filter((w) => w.n);
    if (!count || !work.length) return [];
    const admins = await tx.user.findMany({ where: { role: "ADMIN", status: "ACTIVE", emailNotices: true }, select: { email: true } });
    const text = `${work.map((w) => `${w.label}: ${w.n}`).join(". ")}.`;
    return admins.map((a) => ({ to: a.email, subject: `Hay ${plural(work.reduce((s, w) => s + w.n, 0), "asunto", "asuntos")} por atender`, text, href: "/admin", action: "Abrir administración" }));
  });
}

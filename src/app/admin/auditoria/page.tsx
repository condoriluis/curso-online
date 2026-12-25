import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { dateTime } from "@/modules/format";
import { Empty, Pager, PageTitle } from "@/ui/kit";

export const metadata = { title: "Auditoría" };
const SIZE = 50;
const names: Record<string, string> = {
  "user.make-admin": "Dio acceso de administrador", "user.remove-admin": "Quitó acceso de administrador", "user.suspend": "Suspendió la cuenta", "user.reactivate": "Reactivó la cuenta", "user.revoke-sessions": "Cerró las sesiones",
  "instructor.approved": "Aprobó como instructor", "instructor.rejected": "Rechazó la solicitud", "category.create": "Creó la categoría", "category.update": "Editó la categoría", "category.delete": "Eliminó la categoría", "payout.account": "Cambió su cuenta de retiros", "payout.pay": "Pagó un retiro de", "payout.reject": "Rechazó un retiro de", "ledger.adjust": "Ajustó el saldo de", "instructor.commission": "Cambió la comisión de", "rating.hide": "Ocultó una reseña de", "rating.show": "Mostró una reseña de", "report.dismiss": "Descartó un reporte en", "settings.site": "Cambió la marca o el inicio", "page.save": "Guardó la página", "page.delete": "Eliminó la página", "payment.approve": "Aprobó el pago de", "payment.reject": "Rechazó el pago de", "refund.approve": "Reembolsó en", "refund.reject": "Rechazó un reembolso en", "plan.create": "Creó el plan", "plan.update": "Editó el plan", "coupon.create": "Creó el cupón", "coupon.pause": "Pausó el cupón", "coupon.resume": "Activó el cupón", "settings.sales": "Cambió los ajustes de", "enrollment.grant": "Inscribió en un curso a", "enrollment.revoke": "Retiró el acceso a un curso a", "certificate.revoke": "Revocó el certificado de", "certificate.restore": "Restableció el certificado de", "quiz.grant": "Dio un intento más en", "thread.hide": "Ocultó la pregunta", "thread.show": "Mostró la pregunta", "reply.hide": "Ocultó una respuesta en", "reply.show": "Mostró una respuesta en", "course.import": "Cargó desde archivos el curso", "course.submit": "Envió a revisión el curso", "course.withdraw": "Retiró de la revisión el curso", "course.approve": "Aprobó el curso", "course.return": "Devolvió el curso", "course.archive": "Archivó el curso", "course.restore": "Volvió a publicar el curso", "course.delete": "Eliminó el curso", "course.invite": "Invitó a un instructor al curso", "course.join": "Aceptó enseñar en el curso", "course.decline": "Rechazó enseñar en el curso", "course.leave": "Quitó a un instructor del curso", "course.feature": "Cambió el destacado del curso",
};

export default async function Audit({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  await requireAdmin("/admin/auditoria");
  const pages = Math.max(1, Math.ceil((await db.auditLog.count()) / SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number((await searchParams).pagina)) || 1));
  const rows = await db.auditLog.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * SIZE, take: SIZE, include: { actor: { select: { name: true } } } });
  const by = (type: string) => rows.filter((r) => r.targetType === type).map((r) => r.targetId);
  const [users, courses] = await Promise.all([db.user.findMany({ where: { id: { in: by("User") } }, select: { id: true, name: true } }), db.course.findMany({ where: { id: { in: by("Course") } }, select: { id: true, title: true } })]);
  const labels = new Map([...users.map((u) => [u.id, u.name] as const), ...courses.map((c) => [c.id, c.title] as const)]);
  return (
    <>
      <PageTitle title="Auditoría">Registro de las acciones de administración y publicación. No se puede editar.</PageTitle>
      {rows.length ? <ul className="border-t border-line">{rows.map((r) => {
        const target = labels.get(r.targetId) ?? (r.detail as { name?: string } | null)?.name ?? r.targetId;
        return <li key={r.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-line py-3.5"><span><strong>{r.actor?.name ?? "Cuenta eliminada"}</strong>: {names[r.action] ?? r.action}: {target}</span><time dateTime={r.createdAt.toISOString()} className="num text-sm text-soft">{dateTime(r.createdAt)}</time></li>;
      })}</ul> : <Empty title="Aún no hay acciones registradas">Los cambios que hagan los administradores aparecerán aquí.</Empty>}
      <Pager page={page} pages={pages} url={(p) => `/admin/auditoria?pagina=${p}`} />
    </>
  );
}

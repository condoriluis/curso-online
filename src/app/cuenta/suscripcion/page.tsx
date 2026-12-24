import { requireUser } from "@/modules/auth/session";
import { date, money } from "@/modules/format";
import { mySubscription, settings } from "@/modules/sales/queries";
import { addDays } from "@/modules/sales/rules";
import { CancelSubscription, ResumeSubscription } from "@/ui/sales/buttons";
import { period } from "@/ui/sales/status";
import { ButtonLink, Empty, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Suscripción" };
const names = { ACTIVE: "Activa", CANCELLED: "Cancelada", GRACE: "Por renovar", ENDED: "Terminada" };

export default async function MySubscription() {
  const user = await requireUser("/cuenta/suscripcion");
  const [sub, { graceDays }] = [await mySubscription(user.id), await settings()];
  if (!sub) return <><PageTitle title="Suscripción" /><Empty title="No tienes una suscripción" action={<ButtonLink href="/planes">Ver planes</ButtonLink>}>Con una suscripción estudias todos los cursos incluidos mientras esté vigente.</Empty></>;
  const end = date(sub.currentPeriodEnd);
  return (
    <>
      <PageTitle title="Suscripción" />
      <h2 className="flex flex-wrap items-center gap-3 text-2xl">{sub.plan.name}<Tag strong={sub.state === "ACTIVE"}>{names[sub.state]}</Tag></h2>
      <p className="num mt-1 text-soft">{money(sub.plan.price, sub.plan.currency)} {period(sub.plan.months)}</p>
      <p className="mt-5 max-w-prose">{{ ACTIVE: `Tienes acceso hasta el ${end}. Te avisaremos antes; no hay cobros automáticos.`, CANCELLED: `Conservas el acceso hasta el ${end} y no recibirás recordatorios.`, GRACE: `Terminó el ${end}. Mantienes el acceso hasta el ${date(addDays(sub.currentPeriodEnd, graceDays))} para que puedas renovar.`, ENDED: `Terminó el ${end}. Tu avance y tus certificados siguen guardados.` }[sub.state]}</p>
      <div className="mt-6 flex flex-wrap items-start gap-3"><ButtonLink small href="/planes">{sub.state === "ENDED" ? "Volver a suscribirme" : "Renovar"}</ButtonLink>{sub.state === "ACTIVE" && <CancelSubscription />}{sub.state === "CANCELLED" && <ResumeSubscription />}<ButtonLink small kind="secondary" href="/pedidos">Ver pagos</ButtonLink></div>
    </>
  );
}

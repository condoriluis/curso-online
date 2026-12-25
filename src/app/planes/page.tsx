import type { Metadata } from "next";
import { currentUser } from "@/modules/auth/session";
import { ON_SALE } from "@/modules/catalog/on-sale";
import { db } from "@/modules/db";
import { date, plural } from "@/modules/format";
import { mySubscription, plansOnSale, settings } from "@/modules/sales/queries";
import { site } from "@/modules/site/queries";
import { whatsappUrl } from "@/modules/site/settings";
import { Cover } from "@/ui/weave";
import { Plans } from "@/ui/sales/plans";
import { ButtonLink, Empty, Notice } from "@/ui/kit";

export const metadata: Metadata = { title: "Planes", description: "Estudia todos los cursos incluidos con una suscripción.", alternates: { canonical: "/planes" } };

export default async function PlansPage() {
  const user = await currentUser();
  const [plans, sub, { graceDays }, included] = await Promise.all([plansOnSale(), user && mySubscription(user.id), settings(), db.course.count({ where: { ...ON_SALE, inSubscription: true, price: { gt: 0 } } })]);
  const { whatsapp } = await site();
  const live = sub && sub.state !== "ENDED";
  return (
    <><Cover tone={1} seed="planes"><h1 className="text-4xl sm:text-6xl">Una suscripción, todos los cursos incluidos</h1><p className="mt-5 max-w-prose text-lg text-white/90">{included ? `Hoy son ${plural(included, "curso", "cursos")} de pago, y se suman los que se publiquen. También puedes comprar un curso suelto y conservarlo para siempre.` : "También puedes comprar un curso suelto y conservarlo para siempre."}</p></Cover>
    <div className="wrap py-10 lg:py-14">
      {live && <div className="mb-8"><Notice ok>{sub.state === "GRACE" ? `Tu suscripción terminó el ${date(sub.currentPeriodEnd)}. Renueva para no perder el acceso.` : `Tienes acceso hasta el ${date(sub.currentPeriodEnd)}. Si renuevas ahora, el período nuevo empieza ese día.`}</Notice></div>}
      {plans.length ? <><Plans plans={plans} action={live ? "Renovar" : "Suscribirme"} />
        <section className="mt-12 grid gap-8 md:grid-cols-3">{[["Pagas por período", "Con QR o transferencia. No guardamos tarjetas ni hacemos cobros automáticos: te avisamos tres días antes de que termine."], ["Si dejas de renovar", `${graceDays ? `Tienes ${plural(graceDays, "día", "días")} de gracia. Después se` : "Se"} pausa el acceso, y tu avance queda guardado para cuando vuelvas.`], ["Tus certificados son tuyos", "Los que ya obtuviste siguen siendo válidos aunque termine la suscripción."]].map(([t, x]) => <div key={t}><h2 className="text-xl">{t}</h2><p className="mt-2 text-soft">{x}</p></div>)}</section>{whatsapp && <p className="mt-10"><a className="link" href={whatsappUrl(whatsapp, "Hola, tengo una pregunta sobre los planes.")} rel="noopener noreferrer">Pregunta por WhatsApp</a> si tienes dudas antes de elegir.</p>}</>
        : <Empty title="Las suscripciones abren pronto" action={<ButtonLink href="/cursos">Ver cursos</ButtonLink>}>Mientras tanto puedes explorar el catálogo y empezar con un curso gratuito.</Empty>}
    </div></>
  );
}

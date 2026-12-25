import { canTeach } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { date } from "@/modules/format";
import { Cover } from "@/ui/weave";
import { ApplicationForm } from "@/ui/instructor-forms";
import { ButtonLink, Notice } from "@/ui/kit";

export const metadata = { title: "Enseñar", description: "Comparte lo que sabes con un curso propio.", alternates: { canonical: "/ensenar" } };

export default async function Teach() {
  const user = await currentUser();
  const last = user && (await db.instructorApplication.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }));
  return (
    <><Cover tone={3} seed="ensenar" tall>
        <h1 className="text-[clamp(2.6rem,6vw,4.6rem)] leading-none">Enseña lo que ya sabes hacer</h1>
        <p className="mt-5 max-w-prose text-lg text-white/90">Buscamos personas que practican lo que enseñan. Tus cursos llevan tu nombre y pasan por una revisión antes de publicarse.</p>
      </Cover>
    <div className="wrap grid gap-12 py-12 lg:grid-cols-2 lg:gap-20 lg:py-16">
      <div><h2 className="mb-6 text-3xl">Cómo funciona</h2>
        <ol className="num border-t border-line font-display text-xl">
          {["Cuéntanos tu tema", "Revisamos tu solicitud", "Recibes acceso a tu panel"].map((s, i) => <li key={s} className="flex gap-6 border-b border-line py-4"><span className="font-bold text-action">{i + 1}</span>{s}</li>)}
        </ol>
      </div>
      <section aria-labelledby="solicitud">
        <h2 id="solicitud" className="mb-6 text-3xl">Tu solicitud</h2>
        {!user ? (
          <><p className="mb-6">Necesitas una cuenta para enviarla y seguir su estado.</p><div className="flex flex-wrap gap-3"><ButtonLink href="/registro?next=/ensenar">Crear cuenta</ButtonLink><ButtonLink kind="secondary" href="/ingresar?next=/ensenar">Ingresar</ButtonLink></div></>
        ) : canTeach(user) ? (
          <><p className="mb-6">Ya eres instructor.</p><ButtonLink href="/instructor">Abrir mi panel</ButtonLink></>
        ) : last?.status === "PENDING" ? (
          <Notice ok>Recibimos tu solicitud sobre “{last.topic}” el {date(last.createdAt)}. Está en revisión.</Notice>
        ) : (
          <>{last?.status === "REJECTED" && <div className="mb-6"><Notice ok={false}>No aprobamos tu solicitud anterior. Motivo: {last.reviewNote} Puedes enviar otra.</Notice></div>}<ApplicationForm /></>
        )}
      </section>
    </div></>
  );
}

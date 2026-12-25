import Link from "next/link";
import { canUseAdmin, isAdmin } from "@/modules/auth/policy";
import { requireUser } from "@/modules/auth/session";
import { env } from "@/env";
import { db } from "@/modules/db";
import { dateTime, plural } from "@/modules/format";
import { PasswordForm, RevokeOthers, TwoFactor } from "@/ui/security-forms";
import { ButtonLink, Notice, PageTitle, Tag } from "@/ui/kit";

export const metadata = { title: "Seguridad" };

function device(agent: string | null) {
  const browser = agent?.match(/Edg|Firefox|Chrome|Safari/)?.[0]?.replace("Edg", "Edge");
  const system = agent?.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/)?.[0];
  return [browser, system].filter(Boolean).join(" en ") || "Dispositivo desconocido";
}

export default async function Security({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const user = await requireUser("/cuenta/seguridad");
  const { motivo } = await searchParams;
  const [sessions, password] = await Promise.all([
    db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } }, orderBy: { updatedAt: "desc" }, take: 20 }),
    db.account.count({ where: { userId: user.id, providerId: "credential" } }),
  ]);
  return (
    <div className="space-y-14">
      <div>
        <PageTitle title="Seguridad" />
        {motivo === "admin" && isAdmin(user) && (canUseAdmin(user)
          ? <div className="space-y-4"><Notice ok>Listo. Ya puedes administrar el sitio.</Notice><ButtonLink href="/admin">Ir a administrar</ButtonLink></div>
          : <Notice ok={false}>Para administrar el sitio, primero activa la verificación en dos pasos.</Notice>)}
      </div>
      {password ? (
        <>
          <section><h2 className="mb-5 text-2xl">Verificación en dos pasos</h2><TwoFactor enabled={Boolean(user.twoFactorEnabled)} required={isAdmin(user)} /></section>
          <section><h2 className="mb-5 text-2xl">Contraseña</h2><PasswordForm /></section>
        </>
      ) : <p>Ingresas con Google. Para usar también una contraseña, <Link className="link" href="/recuperar">pide un enlace para crearla</Link>.</p>}
      <section><h2 className="mb-5 text-2xl">Sesiones abiertas</h2>
        <p className="mb-5 max-w-prose text-soft">Puedes usar tu cuenta en {plural(env().MAX_DEVICES, "dispositivo", "dispositivos")} a la vez. Si ingresas en otro, se cierra la sesión más antigua.</p>
        <ul className="mb-5 border-t border-line">{sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5"><span className="font-medium">{device(s.userAgent)} {s.id === user.sessionId && <Tag strong>Esta sesión</Tag>}</span><span className="num text-sm text-soft">Desde {dateTime(s.createdAt)}</span></li>
        ))}</ul>
        {sessions.length > 1 && <RevokeOthers />}
      </section>
    </div>
  );
}

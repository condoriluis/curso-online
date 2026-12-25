import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/modules/db";
import { auth } from "./auth";
import { canTeach, canUseAdmin, isActive, isAdmin, sessionExpired, type Actor } from "./policy";

export type CurrentUser = Actor & { name: string; email: string; sessionId: string };

/** Rol y estado se leen de la base en cada visita: suspender tiene efecto inmediato. */
export const currentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true, name: true, email: true, role: true, status: true, twoFactorEnabled: true,
      instructor: { select: { status: true } },
    },
  });
  if (!user || sessionExpired(user.role, new Date(session.session.createdAt))) return null;
  const { instructor, ...rest } = user;
  const actor = { ...rest, isInstructor: instructor?.status === "ACTIVE", sessionId: session.session.id };
  return isActive(actor) ? actor : null;
});

export async function requireUser(next: string) {
  const user = await currentUser();
  if (!user) redirect(`/ingresar?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(next = "/admin") {
  const user = await requireUser(next);
  if (!isAdmin(user)) redirect("/sin-permiso");
  if (!canUseAdmin(user)) redirect("/cuenta/seguridad?motivo=admin");
  return user;
}

export async function requireInstructor() {
  const user = await requireUser("/instructor");
  if (!canTeach(user)) redirect("/ensenar");
  return user;
}

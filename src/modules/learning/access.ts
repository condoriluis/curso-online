import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { isSubscribed } from "@/modules/sales/rules";
import { getSettings } from "@/modules/sales/settings";
import type { Standing } from "@/modules/auth/policy";

type Db = PrismaClient | Prisma.TransactionClient;
type Basis = { status: "ACTIVE" | "REVOKED"; source: string };

/** La inscripción por suscripción vale mientras la suscripción siga vigente y el curso esté incluido. */
export function standingOf(enrollment: Basis | null, subscribed: boolean, inSubscription: boolean): Standing {
  if (!enrollment) return null;
  if (enrollment.status === "REVOKED") return "REVOKED";
  return enrollment.source !== "SUBSCRIPTION" || (subscribed && inSubscription) ? "ACTIVE" : "LAPSED";
}

export async function hasSubscription(db: Db, userId: string) {
  const sub = await db.subscription.findUnique({ where: { userId } });
  return Boolean(sub) && isSubscribed(sub, (await getSettings(db)).graceDays);
}

/** Único lugar que decide si una inscripción da acceso. */
export async function enrollmentOf(db: Db, userId: string, course: { id: string; inSubscription: boolean }) {
  const enrollment = await db.enrollment.findUnique({ where: { userId_courseId: { userId, courseId: course.id } } });
  const subscribed = enrollment?.source === "SUBSCRIPTION" ? await hasSubscription(db, userId) : false;
  return { enrollment, standing: standingOf(enrollment, subscribed, course.inSubscription) };
}

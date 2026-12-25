/** Reglas de permisos sin acceso a datos, para poder probarlas por completo. */
export type Actor = {
  id: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  twoFactorEnabled?: boolean | null;
  isInstructor: boolean;
};

type CourseRef = { instructorIds: string[]; status: string };

export const isActive = (a: Actor | null): a is Actor => a?.status === "ACTIVE";
export const isAdmin = (a: Actor | null): a is Actor => isActive(a) && a.role === "ADMIN";
/** El panel exige, además del rol, la verificación en dos pasos. */
export const canUseAdmin = (a: Actor | null) => isAdmin(a) && a.twoFactorEnabled === true;
/** Una sesión de administración dura como máximo 12 horas: después hay que volver a verificar los dos pasos. */
export const sessionExpired = (role: Actor["role"], startedAt: Date, now = new Date()) => role === "ADMIN" && now.getTime() - startedAt.getTime() > 12 * 3600_000;
export const canTeach = (a: Actor | null) => isActive(a) && a.isInstructor;

export function canViewCourse(a: Actor | null, course: CourseRef) {
  if (course.status === "PUBLISHED") return true;
  return canUseAdmin(a) || (canTeach(a) && course.instructorIds.includes(a!.id));
}

export const canApplyAsInstructor = (a: Actor | null, hasPending: boolean) =>
  isActive(a) && !a.isInstructor && !hasPending;

/** LAPSED: la inscripción venía de una suscripción que ya no está vigente. */
export type Standing = "ACTIVE" | "LAPSED" | "REVOKED" | null;

/** "student" estudia con avance propio; "editor" ve el curso sin registrar nada. */
export function learnerAccess(a: Actor | null, course: CourseRef, enrollment: Standing): "student" | "editor" | null {
  if (!isActive(a)) return null;
  if (enrollment === "ACTIVE" && (course.status === "PUBLISHED" || course.status === "ARCHIVED")) return "student";
  return canUseAdmin(a) || (canTeach(a) && course.instructorIds.includes(a.id)) ? "editor" : null;
}

type AssetUse = { course: CourseRef; enrollment: Standing; isCover: boolean; isTrailer: boolean; lesson: { isPreview: boolean; isVisible: boolean } | null };

/** Portada, avance y muestras son públicos si el curso lo es; las clases visibles, de quien está inscrito; el resto, de quien edita. */
export function canViewAsset(a: Actor | null, x: AssetUse) {
  const open = x.isCover || x.isTrailer || Boolean(x.lesson?.isPreview && x.lesson.isVisible);
  if (open && x.course.status === "PUBLISHED") return true;
  if (x.lesson?.isVisible && learnerAccess(a, x.course, x.enrollment) === "student") return true;
  return canViewCourse(a, { ...x.course, status: "DRAFT" });
}

/** Solo admite rutas internas, para que un enlace no lleve a otro sitio tras ingresar. */
export function safeNext(value: string | string[] | undefined, fallback = "/cuenta") {
  if (typeof value !== "string" || !/^\/(?![/\\])[^\\\s]*$/.test(value)) return fallback;
  return value;
}

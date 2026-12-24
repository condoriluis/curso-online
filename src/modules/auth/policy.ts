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
export const canTeach = (a: Actor | null) => isActive(a) && a.isInstructor;

export function canViewCourse(a: Actor | null, course: CourseRef) {
  if (course.status === "PUBLISHED") return true;
  return canUseAdmin(a) || (canTeach(a) && course.instructorIds.includes(a!.id));
}

export const canApplyAsInstructor = (a: Actor | null, hasPending: boolean) =>
  isActive(a) && !a.isInstructor && !hasPending;

type AssetUse = { course: CourseRef; isCover: boolean; isTrailer: boolean; lesson: { isPreview: boolean; isVisible: boolean } | null };

/** Portada, avance y muestras son públicos si el curso lo es; el resto exige ser parte del curso. */
export function canViewAsset(a: Actor | null, x: AssetUse) {
  const open = x.isCover || x.isTrailer || Boolean(x.lesson?.isPreview && x.lesson.isVisible);
  if (open && x.course.status === "PUBLISHED") return true;
  return canViewCourse(a, { ...x.course, status: "DRAFT" });
}

/** Solo admite rutas internas, para que un enlace no lleve a otro sitio tras ingresar. */
export function safeNext(value: string | string[] | undefined, fallback = "/cuenta") {
  if (typeof value !== "string" || !/^\/(?![/\\])[^\\\s]*$/.test(value)) return fallback;
  return value;
}

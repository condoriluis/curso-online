import type { Prisma } from "@/generated/prisma/client";

/** Admite alumnos nuevos: está publicado y su titular no está suspendido. Quien ya tiene acceso lo conserva. */
export const ON_SALE = { status: "PUBLISHED", instructors: { some: { isOwner: true, user: { status: "ACTIVE" } } } } as const satisfies Prisma.CourseWhereInput;

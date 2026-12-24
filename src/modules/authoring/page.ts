import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { canEdit, canManage, courseTree } from "./service";

/** Curso y permisos para las pantallas del editor. Quien no puede editarlo recibe un 404. */
export const editorCourse = cache(async (id: string) => {
  const user = await requireUser(`/instructor/cursos/${id}`);
  const course = await db.course.findUnique({
    where: { id },
    include: { ...courseTree, cover: true, trailer: true, reviews: { orderBy: { createdAt: "desc" }, take: 20 }, invitations: { where: { status: "PENDING" }, include: { user: { select: { name: true, email: true } } } } },
  });
  if (!course || !canEdit(user, course)) notFound();
  return { user, course, manage: canManage(user, course), locked: course.status === "IN_REVIEW", live: course.status === "PUBLISHED" || course.status === "ARCHIVED" };
});

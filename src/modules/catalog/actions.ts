"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/modules/audit";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { failure, isUnique, parseForm, success, type FormState } from "@/modules/form";
import { refresh } from "@/modules/authoring/service";
import { slugify } from "./filters";

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Escribe un nombre.").max(60, "Usa como máximo 60 caracteres."),
  description: z.string().trim().max(200, "Usa como máximo 200 caracteres."),
  parentId: z.string().transform((v) => v || null),
  position: z.coerce.number({ error: "Escribe un número." }).int("Escribe un número entero.").min(0, "Usa 0 o más.").max(999, "Usa como máximo 999."),
});

export async function saveCategory(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("/admin/categorias");
  const { data, error } = parseForm(categorySchema, form);
  if (error) return error;
  const { id, ...values } = data;
  const slug = slugify(values.name);
  if (!slug) return failure("Revisa los campos marcados.", { name: "Usa letras o números." });
  try {
    const problem = await db.$transaction(async (tx) => {
      if (values.parentId) {
        const parent = await tx.category.findUnique({ where: { id: values.parentId } });
        // Solo dos niveles: categoría y subcategoría.
        if (!parent || parent.parentId || parent.id === id) return "Elige una categoría principal válida.";
        if (id && (await tx.category.count({ where: { parentId: id } }))) return "Esta categoría tiene subcategorías; no puede depender de otra.";
      }
      // La dirección no cambia al renombrar, para no romper enlaces existentes.
      const row = id ? await tx.category.update({ where: { id }, data: values }) : await tx.category.create({ data: { ...values, slug } });
      if (id) for (const c of await tx.course.findMany({ where: { category: { OR: [{ id }, { parentId: id }] } }, select: { id: true } })) await refresh(tx, c.id);
      await audit(tx, { actorId: admin.id, action: id ? "category.update" : "category.create", targetType: "Category", targetId: row.id, detail: { name: row.name } });
      return null;
    });
    if (problem) return failure("Revisa los campos marcados.", { parentId: problem });
  } catch (e) {
    if (isUnique(e)) return failure("Revisa los campos marcados.", { name: "Ya existe una categoría con ese nombre." });
    throw e;
  }
  revalidatePath("/", "layout");
  return success(id ? "Categoría guardada." : "Categoría creada.");
}

export async function deleteCategory(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("/admin/categorias");
  const id = String(form.get("id") ?? "");
  const problem = await db.$transaction(async (tx) => {
    const row = await tx.category.findUnique({ where: { id }, include: { _count: { select: { courses: true, children: true } } } });
    if (!row) return "Esa categoría ya no existe.";
    if (row._count.courses || row._count.children) return "Primero mueve sus cursos y subcategorías.";
    await tx.category.delete({ where: { id } });
    await audit(tx, { actorId: admin.id, action: "category.delete", targetType: "Category", targetId: id, detail: { name: row.name } });
    return null;
  });
  if (problem) return failure(problem);
  revalidatePath("/", "layout");
  return success("Categoría eliminada.");
}

export async function toggleFeatured(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("/admin/cursos");
  const id = String(form.get("id") ?? "");
  const featured = form.get("featured") === "true";
  const updated = await db.$transaction(async (tx) => {
    const { count } = await tx.course.updateMany({ where: { id, status: "PUBLISHED" }, data: { featured } });
    if (count) await audit(tx, { actorId: admin.id, action: "course.feature", targetType: "Course", targetId: id, detail: { featured } });
    return count;
  });
  if (!updated) return failure("Solo se pueden destacar cursos publicados.");
  revalidatePath("/", "layout");
  return success(featured ? "Curso destacado en el inicio." : "Curso quitado de destacados.");
}

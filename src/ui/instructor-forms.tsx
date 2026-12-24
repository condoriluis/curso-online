"use client";
import { applyAsInstructor, reviewApplication } from "@/modules/instructors/actions";
import { deleteCategory, saveCategory } from "@/modules/catalog/actions";
import { ActionButton, useForm } from "./action-form";
import { buttonClass, Field, inputClass } from "./kit";

export function ApplicationForm() {
  const { state, run, pending, errors, notice } = useForm(applyAsInstructor);
  if (state?.ok) return notice;
  return (
    <form action={run} className="space-y-5">
      <Field label="¿Qué quieres enseñar?" name="topic" required maxLength={120} error={errors.topic} />
      <Field label="Tu experiencia con el tema" name="motivation" error={errors.motivation} hint="Cuenta qué has hecho y a quién le serviría tu curso.">{(p) => <textarea {...p} required minLength={40} maxLength={2000} rows={6} className={`${p.className} py-3`} />}</Field>
      <Field label="Enlace a un trabajo tuyo (opcional)" name="sampleUrl" type="url" placeholder="https://" error={errors.sampleUrl} />
      {notice}
      <button className={buttonClass()} disabled={pending}>{pending ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}

export function ReviewForm({ id }: { id: string }) {
  const { state, run, pending, errors, notice } = useForm(reviewApplication);
  if (state?.ok) return notice;
  return (
    <form action={run} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <Field id={`nota-${id}`} label="Comentario" name="note" error={errors.note} hint="Obligatorio si rechazas.">{(p) => <textarea {...p} rows={2} maxLength={1000} className={`${p.className} py-2.5`} />}</Field>
      {notice}
      <div className="flex gap-3">
        <button name="decision" value="APPROVED" className={buttonClass("primary", true)} disabled={pending}>Aprobar</button>
        <button name="decision" value="REJECTED" className={buttonClass("danger", true)} disabled={pending}>Rechazar</button>
      </div>
    </form>
  );
}

type Category = { id: string; name: string; description: string; position: number; parentId: string | null };

export function CategoryForm({ category, parents }: { category?: Category; parents: { id: string; name: string }[] }) {
  const { run, pending, errors, notice } = useForm(saveCategory);
  const id = category?.id ?? "nueva";
  return (
    <div className="space-y-4">
      <form action={run} className="grid gap-4 sm:grid-cols-2">
        {category && <input type="hidden" name="id" value={category.id} />}
        <Field id={`nombre-${id}`} label="Nombre" name="name" required maxLength={60} defaultValue={category?.name} error={errors.name} />
        <Field id={`padre-${id}`} label="Dentro de" name="parentId" error={errors.parentId}>{(p) => <select {...p} defaultValue={category?.parentId ?? ""} className={inputClass}><option value="">Es una categoría principal</option>{parents.filter((x) => x.id !== category?.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>
        <Field id={`texto-${id}`} label="Descripción" name="description" maxLength={200} defaultValue={category?.description} error={errors.description} />
        <Field id={`orden-${id}`} label="Orden" name="position" type="number" min={0} max={999} required defaultValue={category?.position ?? 0} error={errors.position} />
        <div className="space-y-4 sm:col-span-2">{notice}<button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Guardando…" : category ? "Guardar" : "Crear categoría"}</button></div>
      </form>
      {category && <ActionButton action={deleteCategory} fields={{ id: category.id }} label="Eliminar" kind="danger" confirm={`¿Eliminar “${category.name}”? Esta acción no se puede deshacer.`} />}
    </div>
  );
}

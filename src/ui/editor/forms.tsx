"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as a from "@/modules/authoring/actions";
import { levels } from "@/modules/catalog/filters";
import { buttonClass, Field, inputClass, Notice } from "../kit";
import { useAction } from "./action";
import { SaveBar, useSaver } from "./save";

type Category = { id: string; label: string };
const area = `${inputClass} py-3`;

export function CategorySelect({ categories, ...props }: { categories: Category[] } & React.ComponentProps<"select">) {
  return <select {...props}><option value="">Elige una</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>;
}

export function NewCourse({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const { pending, error, errorFor, act } = useAction();
  return (
    <form className="max-w-xl space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const input = Object.fromEntries(new FormData(e.currentTarget));
      act(() => a.createCourse(input), (id) => router.push(`/instructor/cursos/${id}`));
    }}>
      <Field label="Título" name="title" required minLength={3} maxLength={120} error={errorFor("title")} hint="Di qué podrá hacer la persona. Puedes cambiarlo después." />
      <Field label="Categoría" name="categoryId" error={errorFor("categoryId")}>{(p) => <CategorySelect {...p} required categories={categories} />}</Field>
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <button className={buttonClass()} disabled={pending}>{pending ? "Creando…" : "Crear curso"}</button>
    </form>
  );
}

export type Details = { title: string; subtitle: string; description: string; categoryId: string; level: keyof typeof levels; demoUrl: string; outcomes: string; requirements: string };
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export function DetailsForm({ course, initial, categories, live }: { course: string; initial: Details; categories: Category[]; live: boolean }) {
  const [v, setV] = useState(initial);
  const [pendingReview, setPendingReview] = useState(false);
  const saver = useSaver(v, async (d) => {
    const r = await a.saveDetails(course, { ...d, outcomes: lines(d.outcomes), requirements: lines(d.requirements) });
    if (r.ok) setPendingReview((r.data as { pending: boolean }).pending);
    return r;
  }, !live);
  const bind = (key: keyof Details) => ({ value: v[key], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [key]: e.target.value }) });
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void saver.saveNow(); }}>
      <Field label="Título" name="title" maxLength={120} error={saver.error("title")} hint={live ? "Un título nuevo pasa por revisión antes de verse." : undefined} {...bind("title")} />
      <Field label="Subtítulo" name="subtitle" maxLength={180} error={saver.error("subtitle")} hint={`Una frase con el resultado del curso. ${v.subtitle.length} de 180.`} {...bind("subtitle")} />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Categoría" name="categoryId" error={saver.error("categoryId")}>{(p) => <CategorySelect {...p} categories={categories} {...bind("categoryId")} />}</Field>
        <Field label="Nivel" name="level">{(p) => <select {...p} {...bind("level")}>{Object.entries(levels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</Field>
      </div>
      <Field label="Descripción" name="description" error={saver.error("description")} hint="Una línea en blanco separa párrafos. Usa ## para un subtítulo, - para una lista, **negrita**, `código` y ``` en una línea antes y después de un bloque de código.">{(p) => <textarea {...p} className={area} rows={8} maxLength={8000} {...bind("description")} />}</Field>
      <Field label="Qué podrá hacer al terminar" name="outcomes" error={saver.error("outcomes") ?? saver.error("outcomes.0")} hint="Un resultado por línea, al menos dos.">{(p) => <textarea {...p} className={area} rows={5} {...bind("outcomes")} />}</Field>
      <Field label="Qué necesita antes de empezar" name="requirements" error={saver.error("requirements")} hint="Un requisito por línea. Puede quedar vacío.">{(p) => <textarea {...p} className={area} rows={3} {...bind("requirements")} />}</Field>
      <Field label="Enlace a una demo del proyecto (opcional)" name="demoUrl" type="url" placeholder="https://" error={saver.error("demoUrl")} {...bind("demoUrl")} />
      <SaveBar saver={saver} live={live} note={pendingReview ? "El título nuevo espera revisión" : undefined} />
    </form>
  );
}

export function PriceForm({ course, initial, currency, live }: { course: string; initial: { price: string; inSubscription: boolean }; currency: string; live: boolean }) {
  const [v, setV] = useState(initial);
  const [pendingReview, setPendingReview] = useState(false);
  const saver = useSaver(v, async (d) => {
    const r = await a.savePrice(course, d);
    if (r.ok) setPendingReview((r.data as { pending: boolean }).pending);
    return r;
  }, !live);
  return (
    <form className="max-w-xl space-y-6" onSubmit={(e) => { e.preventDefault(); void saver.saveNow(); }}>
      <Field label={`Precio en ${currency}`} name="price" inputMode="decimal" error={saver.error("price")} hint={live ? "Un precio nuevo pasa por revisión antes de aplicarse. Usa 0 para un curso gratuito." : "Pago único. Usa 0 para un curso gratuito."} value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} />
      <Check label="Incluir en la suscripción" hint="Quienes tengan una suscripción activa podrán verlo cuando esté disponible." checked={v.inSubscription} onChange={(inSubscription) => setV({ ...v, inSubscription })} />
      <SaveBar saver={saver} live={live} note={pendingReview ? "El precio nuevo espera revisión" : undefined} />
    </form>
  );
}

export function Check({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer gap-3">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--c-action)" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span><span className="font-semibold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
    </label>
  );
}

type Lesson = { title: string; content: string; minutes: string; isPreview: boolean; isRequired: boolean; isVisible: boolean };

export function LessonForm({ course, lesson, type, initial, live }: { course: string; lesson: string; type: "VIDEO" | "TEXT" | "FILE" | "QUIZ"; initial: Lesson; live: boolean }) {
  const [v, setV] = useState(initial);
  const saver = useSaver(v, (d) => a.saveLesson(course, lesson, { ...d, minutes: d.minutes.trim() ? Number(d.minutes) : 0 }), !live);
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void saver.saveNow(); }}>
      <Field label="Título de la clase" name="title" maxLength={120} error={saver.error("title")} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
      <Field label={type === "TEXT" ? "Texto de la clase" : "Descripción o apuntes (opcional)"} name="content" error={saver.error("content")} hint="Una línea en blanco separa párrafos. Usa ## para un subtítulo, - para una lista, **negrita**, `código` y ``` en una línea antes y después de un bloque de código.">{(p) => <textarea {...p} className={area} rows={type === "TEXT" ? 16 : 6} maxLength={30000} value={v.content} onChange={(e) => setV({ ...v, content: e.target.value })} />}</Field>
      {type !== "VIDEO" && <div className="max-w-52"><Field label="Duración en minutos" name="minutes" type="number" min={0} max={1000} error={saver.error("minutes")} value={v.minutes} onChange={(e) => setV({ ...v, minutes: e.target.value })} /></div>}
      <fieldset className="space-y-4"><legend className="mb-3 font-semibold">Opciones</legend>
        <Check label="Visible" hint={saver.error("isVisible") ?? "Si la ocultas, no aparece en el temario."} checked={v.isVisible} onChange={(isVisible) => setV({ ...v, isVisible })} />
        <Check label="Clase de muestra" hint="Cualquiera puede verla sin comprar el curso." checked={v.isPreview} onChange={(isPreview) => setV({ ...v, isPreview })} />
        <Check label="Obligatoria" hint="Hace falta completarla para obtener el certificado." checked={v.isRequired} onChange={(isRequired) => setV({ ...v, isRequired })} />
      </fieldset>
      <SaveBar saver={saver} live={live} />
    </form>
  );
}

export function InviteForm({ course }: { course: string }) {
  const { pending, error, errorFor, act } = useAction();
  const [sent, setSent] = useState("");
  return (
    <form className="max-w-xl space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget, data = new FormData(form), email = String(data.get("email"));
      setSent("");
      act(() => a.inviteInstructor(course, { email, sharePct: Number(data.get("sharePct")) }), () => { form.reset(); setSent(email); });
    }}>
      <Field label="Correo del instructor" name="email" type="email" required error={errorFor("email")} hint="Debe ser instructor aprobado. Si ya está en el curso, esto propone un porcentaje nuevo." />
      <Field label="Porcentaje del reparto" name="sharePct" type="number" min={0} max={99} required error={errorFor("sharePct")} hint="Sale de la parte del titular cuando la persona acepta." />
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      {sent && <Notice ok>Invitación enviada a {sent}.</Notice>}
      <button className={buttonClass()} disabled={pending}>{pending ? "Enviando…" : "Enviar invitación"}</button>
    </form>
  );
}

export function SubmitForm({ course, ready }: { course: string; ready: boolean }) {
  const { pending, error, act } = useAction();
  const [note, setNote] = useState("");
  return (
    <form className="max-w-xl space-y-5" onSubmit={(e) => { e.preventDefault(); act(() => a.submitCourse(course, note)); }}>
      <Field label="Nota para quien revisa (opcional)" name="note">{(p) => <textarea {...p} className={area} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      {error && <Notice ok={false}>{error.message}</Notice>}
      <button className={buttonClass()} disabled={pending || !ready}>{pending ? "Enviando…" : "Enviar a revisión"}</button>
      <p className="text-soft">{ready ? "Mientras se revisa no podrás editarlo, pero puedes retirarlo cuando quieras." : "Completa los requisitos de la lista para poder enviarlo."}</p>
    </form>
  );
}

export function DecisionForm({ review, isChange }: { review: string; isChange: boolean }) {
  const { pending, error, errorFor, act } = useAction();
  const [comments, setComments] = useState("");
  const decide = (approve: boolean) => act(() => a.decideReview({ reviewId: review, approve, comments }));
  return (
    <div className="max-w-xl space-y-5">
      <Field label="Comentarios para los instructores" name="comments" error={errorFor("comments")} hint="Obligatorios si devuelves el curso. Se envían por correo.">{(p) => <textarea {...p} className={area} rows={5} maxLength={4000} value={comments} onChange={(e) => setComments(e.target.value)} />}</Field>
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass()} disabled={pending} onClick={() => decide(true)}>{isChange ? "Aprobar cambios" : "Aprobar y publicar"}</button>
        <button type="button" className={buttonClass("danger")} disabled={pending} onClick={() => decide(false)}>{isChange ? "Rechazar cambios" : "Devolver con comentarios"}</button>
      </div>
    </div>
  );
}

export function ProfileEditor({ initial }: { initial: { headline: string; bio: string; website: string } }) {
  const [v, setV] = useState(initial);
  const saver = useSaver(v, a.saveProfile, false);
  return (
    <form className="max-w-xl space-y-6" onSubmit={(e) => { e.preventDefault(); void saver.saveNow(); }}>
      <Field label="Qué enseñas" name="headline" maxLength={120} error={saver.error("headline")} value={v.headline} onChange={(e) => setV({ ...v, headline: e.target.value })} />
      <Field label="Sobre ti" name="bio" error={saver.error("bio")}>{(p) => <textarea {...p} className={area} rows={7} maxLength={2000} value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} />}</Field>
      <Field label="Sitio web (opcional)" name="website" type="url" placeholder="https://" error={saver.error("website")} value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
      <SaveBar saver={saver} live />
    </form>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import * as a from "@/modules/learning/actions";
import { RunButton, useAction } from "../editor/action";
import { Check } from "../editor/forms";
import { buttonClass, Field, inputClass } from "../kit";

export function Enroll({ course }: { course: string }) {
  const router = useRouter();
  const { pending, error, act } = useAction();
  return <div><button type="button" className={`${buttonClass()} w-full`} disabled={pending} onClick={() => act(() => a.enroll(course), (slug) => router.push(`/aprender/${slug}`))}>{pending ? "Inscribiendo…" : "Inscribirme gratis"}</button>{error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}</div>;
}

export function ClaimCertificate({ course }: { course: string }) {
  const router = useRouter();
  const { pending, error, act } = useAction();
  return <div><button type="button" className={buttonClass()} disabled={pending} onClick={() => act(() => a.claimCertificate(course), (r) => router.push(`/certificados/${r.code}`))}>Obtener certificado</button>{error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}</div>;
}

export const GrantAttempt = ({ lesson, user, title }: { lesson: string; user: string; title: string }) => <RunButton label={`Dar otro intento en “${title}”`} run={() => a.grantAttempt(lesson, user)} />;
export const RevokeCourse = ({ id, title }: { id: string; title: string }) => <RunButton kind="danger" label="Retirar acceso" run={() => a.revokeCourse(id)} confirm={`¿Retirar el acceso a “${title}”? Su avance se conserva por si lo restableces.`} />;
export const RevokeCertificate = ({ id, revoked }: { id: string; revoked: boolean }) => revoked ? <RunButton label="Restablecer certificado" run={() => a.setCertificateRevoked(id, false)} /> : <RunButton kind="danger" label="Revocar certificado" run={() => a.setCertificateRevoked(id, true)} confirm="Quien abra el enlace verá que fue revocado. ¿Continuar?" />;

export function GrantCourse({ user, courses }: { user: string; courses: { id: string; title: string }[] }) {
  const { pending, error, errorFor, act } = useAction();
  return (
    <form className="max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; act(() => a.grantCourse(user, String(new FormData(f).get("courseId"))), () => f.reset()); }}>
      <Field label="Inscribir en un curso" name="courseId" error={errorFor("courseId")} hint="Da acceso permanente, sin pago.">{(p) => <select {...p} required defaultValue=""><option value="">Elige un curso</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>}</Field>
      {error && !error.field && <p role="alert" className="text-danger">{error.message}</p>}
      <button className={buttonClass("primary", true)} disabled={pending}>Inscribir</button>
    </form>
  );
}

export function RatingForm({ course, initial }: { course: string; initial: { stars: number; comment: string } | null }) {
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [saved, setSaved] = useState(false);
  const { pending, error, errorFor, act } = useAction();
  return (
    <form className="max-w-prose space-y-4" onSubmit={(e) => { e.preventDefault(); act(() => a.saveRating(course, { stars, comment }), () => setSaved(true)); }}>
      <fieldset><legend className="mb-1.5 font-semibold">Tu valoración</legend>
        <div className="flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className={`cursor-pointer rounded-sm p-1.5 text-3xl leading-none has-focus-visible:outline-2 has-focus-visible:outline-action ${n <= stars ? "text-progress" : "text-field"}`}><input type="radio" name="stars" className="sr-only" checked={stars === n} onChange={() => { setStars(n); setSaved(false); }} aria-label={n === 1 ? "1 estrella" : `${n} estrellas`} /><span aria-hidden>{n <= stars ? "★" : "☆"}</span></label>)}</div>
        {errorFor("stars") && <p role="alert" className="text-sm text-danger">{errorFor("stars")}</p>}</fieldset>
      <Field label="Qué te pareció" name="comment" error={errorFor("comment")} hint="Se publica con tu nombre.">{(p) => <textarea {...p} rows={4} maxLength={1000} className={`${inputClass} py-3`} value={comment} onChange={(e) => { setComment(e.target.value); setSaved(false); }} />}</Field>
      {error && !error.field && <p role="alert" className="text-danger">{error.message}</p>}
      <div className="flex flex-wrap items-center gap-4"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Guardando…" : initial ? "Actualizar reseña" : "Publicar reseña"}</button>
        {initial && <button type="button" className="link text-sm text-soft" disabled={pending} onClick={() => { if (confirm("¿Eliminar tu reseña?")) act(() => a.deleteRating(course), () => { setStars(0); setComment(""); setSaved(false); }); }}>Eliminar</button>}
        {saved && <span role="status" className="text-soft">Reseña guardada.</span>}</div>
    </form>
  );
}

/** Al abrir los avisos se marcan como leídos; la lista ya mostrada conserva cuáles eran nuevos. */
export function MarkRead() {
  useEffect(() => { void a.markNoticesRead().catch(() => {}); }, []);
  return null;
}

export function EmailNotices({ on }: { on: boolean }) {
  const { pending, error, act } = useAction();
  return <div><Check label="Recibir por correo preguntas y respuestas" hint="Los avisos de seguridad, certificados y publicación se envían siempre." checked={on} disabled={pending} onChange={(v) => act(() => a.setEmailNotices(v))} />{error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}</div>;
}
export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState("Copiar enlace");
  return <button type="button" className={buttonClass("secondary")} onClick={() => navigator.clipboard.writeText(url).then(() => setState("Enlace copiado"), () => setState("No se pudo copiar"))}><span role="status">{state}</span></button>;
}

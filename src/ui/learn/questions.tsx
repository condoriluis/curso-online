"use client";
import { useState } from "react";
import * as a from "@/modules/learning/actions";
import { useAction } from "../editor/action";
import { Report } from "../moderation";
import { buttonClass, Field, inputClass, Tag } from "../kit";

export type ReplyView = { id: string; body: string; author: string; date: string; mine: boolean; isInstructor: boolean; hidden: boolean };
export type ThreadView = { id: string; title: string; body: string; author: string; date: string; mine: boolean; resolved: boolean; hidden: boolean; replies: ReplyView[] };

export function AskForm({ lesson }: { lesson: string }) {
  const { pending, error, errorFor, act } = useAction();
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(true)}>Hacer una pregunta</button>;
  return (
    <form className="space-y-4 rounded-md border border-line p-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => a.ask(lesson, String(f.get("title")), String(f.get("body"))), () => setOpen(false)); }}>
      <Field label="Tu pregunta en una línea" name="title" autoFocus required maxLength={150} error={errorFor("title")} />
      <Field label="Detalles" name="body" error={errorFor("body")} hint="Qué intentaste y qué esperabas que pasara.">{(p) => <textarea {...p} required rows={5} maxLength={5000} className={`${inputClass} py-3`} />}</Field>
      {error && !error.field && <p role="alert" className="text-danger">{error.message}</p>}
      <div className="flex gap-2"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Publicando…" : "Publicar pregunta"}</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(false)}>Cancelar</button></div>
    </form>
  );
}

const small = "link text-sm text-soft";

export function Thread({ thread: t, teaches, heading: H = "h3" }: { thread: ThreadView; teaches: boolean; heading?: "h2" | "h3" }) {
  const { pending, error, act } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <article id={`pregunta-${t.id}`} className="border-t border-line py-6 target:border-progress">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><H className="text-xl">{t.title}</H>{t.resolved && <Tag strong>Resuelta</Tag>}{t.hidden && <Tag>Oculta</Tag>}</div>
      <p className="num mt-0.5 text-sm text-soft">{t.author}, {t.date}</p>
      <p className="mt-3 max-w-prose whitespace-pre-line break-words">{t.body}</p>
      {t.replies.length > 0 && <ul className="mt-5 space-y-5 border-l-2 border-line pl-5">{t.replies.map((r) => (
        <li key={r.id}>
          <p className="num text-sm"><strong>{r.author}</strong> {r.isInstructor && <Tag strong>Instructor</Tag>} {r.hidden && <Tag>Oculta</Tag>} <span className="text-soft">{r.date}</span></p>
          <p className="mt-1 max-w-prose whitespace-pre-line break-words">{r.body}</p>
          <div className="mt-1 flex gap-4">
            {r.mine && <button type="button" className={small} disabled={pending} onClick={() => { if (confirm("¿Eliminar tu respuesta?")) act(() => a.changeReply(r.id, "delete")); }}>Eliminar</button>}
            {teaches && !r.mine && <button type="button" className={small} disabled={pending} onClick={() => act(() => a.changeReply(r.id, r.hidden ? "show" : "hide"))}>{r.hidden ? "Mostrar" : "Ocultar"}</button>}
            {!r.mine && !teaches && <Report type="REPLY" target={r.id} />}
          </div>
        </li>
      ))}</ul>}
      {open ? (
        <form className="mt-5 max-w-prose space-y-3" onSubmit={(e) => { e.preventDefault(); const body = String(new FormData(e.currentTarget).get("body")); act(() => a.reply(t.id, body), () => setOpen(false)); }}>
          <label htmlFor={`r-${t.id}`} className="block font-semibold">Tu respuesta</label>
          <textarea id={`r-${t.id}`} name="body" autoFocus required rows={4} maxLength={5000} className={`${inputClass} py-3`} />
          <div className="flex gap-2"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Publicando…" : "Responder"}</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(false)}>Cancelar</button></div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" className={buttonClass("secondary", true)} aria-label={`Responder a ${t.title}`} onClick={() => setOpen(true)}>Responder</button>
          {(t.mine || teaches) && <button type="button" className={small} disabled={pending} onClick={() => act(() => a.changeThread(t.id, t.resolved ? "reopen" : "resolve"))}>{t.resolved ? "Volver a abrir" : "Marcar como resuelta"}</button>}
          {teaches && !t.mine && <button type="button" className={small} disabled={pending} onClick={() => act(() => a.changeThread(t.id, t.hidden ? "show" : "hide"))}>{t.hidden ? "Mostrar" : "Ocultar"}</button>}
          {!t.mine && !teaches && <Report type="THREAD" target={t.id} />}
          {t.mine && !t.replies.length && <button type="button" className={small} disabled={pending} onClick={() => { if (confirm("¿Eliminar tu pregunta?")) act(() => a.changeThread(t.id, "delete")); }}>Eliminar</button>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}
    </article>
  );
}

"use client";
import { useState } from "react";
import * as a from "@/modules/learning/actions";
import { clock } from "@/modules/learning/rules";
import { useAction } from "../editor/action";
import { buttonClass, inputClass } from "../kit";
import { currentVideo } from "./player";

type Note = { id: string; body: string; atSec: number | null };

export function Notes({ lesson, notes, hasVideo }: { lesson: string; notes: Note[]; hasVideo: boolean }) {
  const [body, setBody] = useState("");
  const [timed, setTimed] = useState(hasVideo);
  const { pending, error, act } = useAction();
  return (
    <div className="max-w-prose">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => a.addNote(lesson, body, timed && hasVideo ? Math.floor(currentVideo()?.currentTime ?? 0) : null), () => setBody("")); }}>
        <label htmlFor="nota" className="block font-semibold">Nota nueva</label>
        <textarea id="nota" rows={3} maxLength={3000} required className={`${inputClass} py-3`} value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap items-center gap-4">
          <button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Guardando…" : "Guardar nota"}</button>
          {hasVideo && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-(--c-action)" checked={timed} onChange={(e) => setTimed(e.target.checked)} />Con el momento del video</label>}
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error.message}</p>}
      </form>
      {notes.length ? <ul className="mt-7 border-t border-line">{notes.map((n) => <NoteItem key={n.id} note={n} />)}</ul> : <p className="mt-7 text-soft">Tus notas son privadas y aparecerán aquí.</p>}
    </div>
  );
}

function NoteItem({ note }: { note: Note }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { pending, error, act } = useAction();
  return (
    <li className="border-b border-line py-4">
      {draft === null ? <p className="whitespace-pre-line break-words">{note.body}</p> : <textarea aria-label="Editar nota" autoFocus rows={3} maxLength={3000} className={`${inputClass} py-3`} value={draft} onChange={(e) => setDraft(e.target.value)} />}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
        {note.atSec !== null && <button type="button" className="num font-semibold text-action underline underline-offset-4" aria-label={`Ir al minuto ${clock(note.atSec)} del video`} onClick={() => { const v = currentVideo(); if (v) { v.currentTime = note.atSec!; v.scrollIntoView({ block: "nearest" }); void v.play().catch(() => {}); } }}>{clock(note.atSec)}</button>}
        {draft === null ? <button type="button" className="link text-soft" onClick={() => setDraft(note.body)}>Editar</button>
          : <><button type="button" className="link font-semibold" disabled={pending} onClick={() => act(() => a.saveNote(note.id, draft), () => setDraft(null))}>Guardar</button><button type="button" className="link text-soft" onClick={() => setDraft(null)}>Cancelar</button></>}
        <button type="button" className="link text-soft" disabled={pending} onClick={() => { if (confirm("¿Eliminar esta nota?")) act(() => a.deleteNote(note.id)); }}>Eliminar</button>
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error.message}</p>}
    </li>
  );
}

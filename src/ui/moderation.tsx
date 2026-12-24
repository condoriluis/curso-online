"use client";
import { useState } from "react";
import { moderate, report } from "@/modules/moderation/actions";
import { RunButton, useAction } from "./editor/action";
import { buttonClass, Field, inputClass } from "./kit";

type Type = "RATING" | "THREAD" | "REPLY";
export function Report({ type, target }: { type: Type; target: string }) {
  const { pending, error, act } = useAction();
  const [state, setState] = useState<"closed" | "open" | "sent">("closed");
  if (state === "sent") return <p role="status" className="text-sm text-soft">Gracias. Lo revisaremos.</p>;
  if (state === "closed") return <button type="button" className="link text-sm text-soft" onClick={() => setState("open")}>Reportar</button>;
  return (
    <form className="my-3 w-full max-w-prose space-y-3" onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); act(() => report(type, target, reason), () => setState("sent")); }}>
      <Field id={`reporte-${target}`} label="¿Qué ocurre?" name="reason" error={error?.message}>{(p) => <textarea {...p} autoFocus required rows={2} maxLength={500} className={`${inputClass} py-3`} />}</Field>
      <div className="flex gap-2"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Enviando…" : "Enviar reporte"}</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setState("closed")}>Cancelar</button></div>
    </form>
  );
}
export function Moderate({ type, target, hidden, reported }: { type: Type; target: string; hidden: boolean; reported?: boolean }) {
  return (
    <div className="flex shrink-0 gap-2">
      {reported && <RunButton label="Está bien" run={() => moderate(type, target, false)} />}
      {hidden ? !reported && <RunButton label="Mostrar" run={() => moderate(type, target, false)} /> : <RunButton kind="danger" label="Ocultar" run={() => moderate(type, target, true)} />}
    </div>
  );
}

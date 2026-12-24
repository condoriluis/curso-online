"use client";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/modules/form";
import { buttonClass, Notice } from "./kit";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** Botón que ejecuta una acción. Con `confirm` explica la consecuencia antes de seguir. */
export function ActionButton({ action, fields, label, confirm, kind = "secondary" }: { action: Action; fields: Record<string, string>; label: string; confirm?: string; kind?: "primary" | "secondary" | "danger" }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button className={buttonClass(kind, true)} disabled={pending}>{pending ? "Guardando…" : label}</button>
      {state && <p role={state.ok ? "status" : "alert"} className={`mt-1.5 text-sm ${state.ok ? "text-soft" : "text-danger"}`}>{state.message}</p>}
    </form>
  );
}

export function useForm(action: Action) {
  const [state, run, pending] = useActionState(action, null);
  return { state, run, pending, errors: state?.fields ?? {}, notice: state && <Notice ok={state.ok}>{state.message}</Notice> as ReactNode };
}

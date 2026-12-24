"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Result } from "@/modules/authoring/actions";
import { buttonClass } from "../kit";

/** Ejecuta una acción del editor y muestra su error junto al control. */
export function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  function act<T>(work: () => Promise<Result<T>>, done?: (data: T) => void) {
    start(async () => {
      setError(null);
      try {
        const r = await work();
        if (r.ok) done?.(r.data);
        else setError(r);
      } catch {
        setError({ message: "No hay conexión con el servidor. Reintenta en un momento." });
      }
    });
  }
  return { pending, error, act, errorFor: (f: string) => (error?.field === f ? error.message : undefined) };
}

export function RunButton<T>({ run, label, confirm, kind = "secondary", small = true, to }: { run: () => Promise<Result<T>>; label: string; confirm?: string; kind?: "primary" | "secondary" | "danger"; small?: boolean; to?: string | "editor" }) {
  const { pending, error, act } = useAction();
  const router = useRouter();
  return (
    <div>
      <button type="button" className={buttonClass(kind, small)} disabled={pending} onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        act(run, (data) => { if (to) router.push(to === "editor" ? `/instructor/cursos/${data}` : to); });
      }}>{pending ? "Un momento…" : label}</button>
      {error && <p role="alert" className="mt-1.5 max-w-md text-sm text-danger">{error.message}</p>}
    </div>
  );
}

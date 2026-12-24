"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Envía el archivo tal cual; el servidor lo valida y lo convierte. */
export function useFile(url: (form: FormData) => string, done?: () => void) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget), file = form.get("file") as File;
    if (!file.size) return setState({ busy: false, error: "Elige un archivo." });
    if (file.size > 8 * 1024 ** 2) return setState({ busy: false, error: "El archivo supera el límite de 8 MB." });
    setState({ busy: true });
    try {
      const r = await fetch(url(form), { method: "POST", body: file });
      const error = r.ok ? undefined : ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No pudimos guardar el archivo. Vuelve a intentarlo.";
      setState({ busy: false, error });
      if (!error) { done?.(); router.refresh(); }
    } catch {
      setState({ busy: false, error: "Se cortó la conexión. Vuelve a intentarlo." });
    }
  }
  return { ...state, submit };
}
export const fileClass = "block w-full rounded-md border border-field bg-panel p-2.5 file:mr-4 file:rounded-sm file:border-0 file:bg-tint file:px-3 file:py-2 file:font-semibold file:text-action";

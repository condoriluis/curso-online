"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Result } from "@/modules/authoring/actions";
import { buttonClass } from "../kit";

type Status = { state: "idle" | "saving" | "saved" | "error"; at?: string; message?: string; field?: string };

/**
 * Guarda un formulario. En borradores lo hace solo, un segundo después de escribir;
 * en cursos publicados espera al botón, porque el cambio se ve de inmediato.
 */
export function useSaver<T>(value: T, save: (value: T) => Promise<Result<unknown>>, auto: boolean) {
  const current = JSON.stringify(value);
  const [saved, setSaved] = useState(current);
  const [tried, setTried] = useState(current);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const latest = useRef(save);
  useEffect(() => { latest.current = save; });
  const dirty = current !== saved;
  const saving = status.state === "saving";

  const flush = useCallback(async (snapshot: string) => {
    setTried(snapshot);
    setStatus({ state: "saving" });
    try {
      const result = await latest.current(JSON.parse(snapshot) as T);
      if (!result.ok) return setStatus({ state: "error", message: result.message, field: result.field });
      setSaved(snapshot);
      setStatus({ state: "saved", at: new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) });
    } catch {
      setStatus({ state: "error", message: "Sin conexión. Tus cambios siguen aquí; vuelve a guardar en un momento." });
    }
  }, []);

  useEffect(() => {
    // Un valor rechazado no se reintenta solo hasta que la persona lo cambie.
    if (!auto || saving || !dirty || current === tried) return;
    const timer = setTimeout(() => flush(current), 1000);
    return () => clearTimeout(timer);
  }, [auto, saving, dirty, current, tried, flush]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const error = (field: string) => (status.state === "error" && status.field === field ? status.message : undefined);
  return { status, dirty, saving, error, saveNow: () => flush(current) };
}

export function SaveBar({ saver, live, note, idle }: { saver: ReturnType<typeof useSaver>; live: boolean; note?: string; idle?: string }) {
  const { status, dirty, saving, saveNow } = saver;
  const text = saving ? "Guardando…" : status.state === "error" ? status.message : dirty ? "Cambios sin guardar" : status.state === "saved" ? `Guardado a las ${status.at}` : idle ?? (live ? "Los cambios se ven en el sitio al guardar" : "Se guarda automáticamente");
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-page px-1 py-3">
      <p role={status.state === "error" ? "alert" : "status"} className={status.state === "error" ? "text-danger" : "text-soft"}>{text}{!dirty && status.state === "saved" && note && `. ${note}`}</p>
      <button type="button" className={buttonClass(live ? "primary" : "secondary", true)} disabled={saving || !dirty} onClick={saveNow}>{live ? "Guardar y publicar" : "Guardar ahora"}</button>
    </div>
  );
}

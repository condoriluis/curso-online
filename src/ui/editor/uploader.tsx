"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { buttonClass } from "../kit";

const accepts = { cover: "image/jpeg,image/png,image/webp", trailer: "video/mp4,video/webm", video: "video/mp4,video/webm", resource: ".pdf,.zip,.docx,.xlsx,.pptx,.txt,.md,.csv,.json,.srt,.vtt", captions: ".srt,.vtt" };

/** Partes pequeñas: ninguna petición llega al límite de tiempo o tamaño de un servidor intermedio. */
const PART = 8 * 1024 ** 2;

/** Lee la duración en el navegador; también detecta videos que no se podrían reproducir. */
function readDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const end = (work: () => void) => { clearTimeout(timer); URL.revokeObjectURL(url); video.removeAttribute("src"); work(); };
    const timer = setTimeout(() => end(() => reject(new Error())), 20_000);
    const check = () => {
      if (Number.isFinite(video.duration)) end(() => resolve(Math.round(video.duration)));
      // Las grabaciones de pantalla en WebM no declaran su duración hasta llegar al final.
      else video.currentTime = 1e8;
    };
    video.preload = "metadata";
    video.onloadedmetadata = check;
    video.ondurationchange = () => { if (Number.isFinite(video.duration)) check(); };
    video.onerror = () => end(() => reject(new Error()));
    video.src = url;
  });
}

export function Uploader({ course, slot, lesson, label, hint }: { course: string; slot: keyof typeof accepts; lesson?: string; label: string; hint: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<XMLHttpRequest | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const cancelled = useRef(false);
  useEffect(() => () => { cancelled.current = true; request.current?.abort(); }, []);
  useEffect(() => {
    if (progress === null) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [progress]);

  async function send(file: File) {
    setMessage(null);
    setProgress(0);
    const query = new URLSearchParams({ tipo: slot, ...(lesson && { clase: lesson }) });
    if (slot === "video" || slot === "trailer") {
      try {
        query.set("duracion", String(await readDuration(file)));
      } catch {
        setProgress(null);
        return setMessage({ ok: false, text: "El navegador no puede reproducir este video. Expórtalo como MP4 con códec H.264." });
      }
    }
    const result = await sendParts(file);
    setProgress(null);
    if (result) return setMessage({ ok: false, text: result });
    setMessage({ ok: true, text: "Archivo guardado." });
    router.refresh();

    /** Envía el archivo por partes y retoma tras un corte. Devuelve el error, o null si terminó. */
    async function sendParts(file: File): Promise<string | null> {
      cancelled.current = false;
      query.set("subida", crypto.randomUUID());
      query.set("total", String(file.size));
      let offset = 0, failures = 0;
      while (!cancelled.current) {
        query.set("desde", String(offset));
        const r = await post(file.slice(offset, offset + PART), (n) => setProgress(Math.min(100, Math.floor(((offset + n) / Math.max(1, file.size)) * 100))));
        if (r.status === 200 && r.body.done) return null;
        if (r.status === 200 && r.body.offset !== undefined) { offset = r.body.offset; failures = 0; continue; }
        const temporary = r.status === 0 || r.status === 409 || r.status === 425 || r.status >= 502;
        if (!temporary) return r.body.error ?? "No pudimos guardar el archivo. Vuelve a intentarlo.";
        if (++failures > 6) return "No se pudo recuperar la conexión. Vuelve a intentarlo.";
        if (r.status === 409 && r.body.offset !== undefined) offset = r.body.offset;
        else await new Promise((next) => setTimeout(next, 500 * 2 ** failures));
      }
      return "Subida cancelada.";
    }
    function post(part: Blob, onProgress: (sent: number) => void) {
      return new Promise<{ status: number; body: { error?: string; offset?: number; done?: boolean } }>((resolve) => {
        const xhr = (request.current = new XMLHttpRequest());
        xhr.open("POST", `/api/cursos/${course}/archivos?${query}`);
        xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name));
        xhr.upload.onprogress = (e) => onProgress(e.loaded);
        xhr.onloadend = () => {
          let body = {};
          try { body = JSON.parse(xhr.responseText); } catch { /* sin respuesta, o respuesta de un proxy intermedio */ }
          resolve({ status: xhr.status, body });
        };
        xhr.send(part);
      });
    }
  }
  const cancel = () => { cancelled.current = true; request.current?.abort(); };

  return (
    <div className="rounded-md border border-dashed border-field p-4" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && progress === null) void send(f); }}>
      <input ref={input} type="file" accept={accepts[slot]} className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void send(f); }} />
      {progress === null ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" className={buttonClass("secondary", true)} onClick={() => input.current?.click()}><Upload aria-hidden className="size-4" />{label}</button>
          <span className="text-sm text-soft">{hint}</span>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <progress className="h-2 flex-1 accent-(--c-action)" max={100} value={progress} aria-label="Progreso de la subida" />
          <span className="num w-24 text-sm">{progress < 100 ? `${progress} %` : "Guardando…"}</span>
          <button type="button" className={buttonClass("secondary", true)} onClick={cancel}>Cancelar</button>
        </div>
      )}
      {message && <p role={message.ok ? "status" : "alert"} className={`mt-2 text-sm ${message.ok ? "text-soft" : "text-danger"}`}>{message.text}</p>}
    </div>
  );
}

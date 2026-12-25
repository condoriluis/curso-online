"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Check, Maximize, Minimize } from "lucide-react";
import { setLessonDone } from "@/modules/learning/actions";
import { useAction } from "../editor/action";
import { buttonClass, ButtonLink } from "../kit";

export const VIDEO_ID = "video-clase";
export const currentVideo = () => document.getElementById(VIDEO_ID) as HTMLVideoElement | null;
export type Next = { href: string; title: string } | null;

function ping(lessonId: string, position: number | null, seconds: number) {
  // keepalive: la última posición se envía aunque se cierre la pestaña.
  return fetch("/api/progreso", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ lessonId, position, seconds }) }).then((r) => r.ok, () => false);
}

/** Recuerda la clase abierta para "Continuar", también si no tiene video. */
export function Visit({ lesson }: { lesson: string }) {
  useEffect(() => { void ping(lesson, null, 0); }, [lesson]);
  return null;
}

const corners = ["left-[4%] top-[6%]", "right-[4%] top-[42%]", "left-[30%] top-[70%]", "right-[4%] top-[8%]", "left-[4%] top-[48%]"];

/** Correo de quien estudia sobre el video: una copia grabada muestra de quién salió. Cambia de lugar para que no se pueda recortar. */
function Mark({ text }: { text: string }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setAt((i) => (i + 1) % corners.length), 20_000);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden data-testid="marca" className={`pointer-events-none absolute max-w-[90%] truncate text-xs text-white/50 select-none [text-shadow:0_0_3px_#000] sm:text-sm ${corners[at]}`}>{text}</span>;
}

/** La pantalla completa abarca el video y la marca. El iPhone solo permite ampliar el video. */
function FullScreen({ box }: { box: RefObject<HTMLDivElement | null> }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const change = () => setOn(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (box.current?.requestFullscreen) return void box.current.requestFullscreen().catch(() => undefined);
    (currentVideo() as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };
  const Icon = on ? Minimize : Maximize;
  return <button type="button" onClick={toggle} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-tint"><Icon aria-hidden className="size-5" />{on ? "Salir de pantalla completa" : "Pantalla completa"}</button>;
}

const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2];

export function VideoPlayer({ lesson, src, captions, start: saved, record, mark, next }: { lesson: string; src: string; captions?: string; start: number; record: boolean; mark?: string; next: Next }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  // Solo cuenta la posición al abrir: guardar una nota refresca la página y no debe mover el video.
  const [start] = useState(saved);
  const [speed, setSpeed] = useState(1);
  const [lost, setLost] = useState(false);
  const [ended, setEnded] = useState(false);
  const { error, act } = useAction();
  const [certificate, setCertificate] = useState<string | null>(null);

  useEffect(() => {
    const v = video.current!;
    const place = () => {
      const rate = Number(localStorage.getItem("velocidad"));
      if (speeds.includes(rate)) { v.playbackRate = rate; setSpeed(rate); }
      // Cerca del final se empieza de nuevo: retomar en los créditos no sirve.
      if (start > 5 && (!Number.isFinite(v.duration) || start < v.duration - 10)) v.currentTime = start;
    };
    if (v.readyState >= 1) place(); else v.addEventListener("loadedmetadata", place, { once: true });
    if (!record) return () => v.removeEventListener("loadedmetadata", place);

    let since: number | null = null, spent = 0;
    const count = () => { if (since !== null) { spent += (performance.now() - since) / 1000; since = v.paused || v.seeking ? null : performance.now(); } };
    const send = () => {
      count();
      const seconds = Math.min(60, Math.floor(spent));
      if (v.readyState < 1) return;
      spent -= seconds;
      void ping(lesson, Math.floor(v.currentTime), seconds).then((ok) => { setLost(!ok); if (!ok) spent += seconds; });
    };
    const playing = () => { count(); since = performance.now(); };
    const stop = () => { count(); since = null; };
    const pause = () => { stop(); send(); };
    const hide = () => { if (document.visibilityState === "hidden") send(); };
    const timer = setInterval(() => { if (!v.paused) send(); }, 15_000);
    v.addEventListener("playing", playing); v.addEventListener("waiting", stop); v.addEventListener("pause", pause);
    document.addEventListener("visibilitychange", hide); window.addEventListener("pagehide", send);
    return () => {
      if (!v.paused) send();
      clearInterval(timer);
      v.removeEventListener("loadedmetadata", place); v.removeEventListener("playing", playing); v.removeEventListener("waiting", stop); v.removeEventListener("pause", pause);
      document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", send);
    };
  }, [lesson, start, record]);

  return (
    <div ref={box} className="[&:fullscreen]:flex [&:fullscreen]:h-full [&:fullscreen]:flex-col [&:fullscreen]:bg-black">
      <div className="relative min-h-0 flex-1">
      <video ref={video} id={VIDEO_ID} controls controlsList="nodownload nofullscreen noremoteplayback" disablePictureInPicture onContextMenu={(e) => e.preventDefault()} playsInline preload="metadata" src={src} className="aspect-video max-h-[74dvh] w-full bg-black in-[:fullscreen]:h-full in-[:fullscreen]:max-h-none" onPlay={() => setEnded(false)} onRateChange={(e) => setSpeed(e.currentTarget.playbackRate)}
        onEnded={() => { setEnded(true); if (record) act(() => setLessonDone(lesson, true), (r) => setCertificate(r?.code ?? null)); }}>
        {captions && <track kind="captions" srcLang="es" label="Español" src={captions} />}
      </video>
      {mark && <Mark text={mark} />}
      </div>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
        <p role="status" className="text-sm text-soft">
          {error ? <span className="text-danger">{error.message}</span> : ended ? (certificate ? <>Terminaste el curso. <Link className="link font-semibold text-ink" href={`/certificados/${certificate}`}>Ver mi certificado</Link></> : next ? <>Clase terminada. Sigue: <Link className="link font-semibold text-ink" href={next.href}>{next.title}</Link></> : "Clase terminada.") : lost ? "Sin conexión: tu avance se guardará al volver." : start > 5 && record ? "Retomas donde quedaste." : ""}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><FullScreen box={box} /><label className="flex items-center gap-2 text-sm">Velocidad
          <select className="num rounded-md border border-field bg-panel px-2 py-1.5" value={speed} onChange={(e) => { const s = Number(e.target.value); video.current!.playbackRate = s; localStorage.setItem("velocidad", String(s)); }}>
            {[...new Set([...speeds, speed])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{String(s).replace(".", ",")}×</option>)}
          </select>
        </label></div>
      </div>
    </div>
  );
}

export function DoneButton({ lesson, done, next }: { lesson: string; done: boolean; next: Next }) {
  const router = useRouter();
  const { pending, error, act } = useAction();
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {done ? (
          <><span className="inline-flex items-center gap-2 font-semibold text-action"><Check aria-hidden className="size-5" />Clase completada</span>
            <button type="button" className="link text-sm text-soft" disabled={pending} onClick={() => act(() => setLessonDone(lesson, false))}>Desmarcar</button>
            {next && <ButtonLink href={next.href}>Siguiente clase</ButtonLink>}</>
        ) : (
          <><button type="button" className={buttonClass()} disabled={pending} onClick={() => act(() => setLessonDone(lesson, true), (r) => router.push(r ? `/certificados/${r.code}` : next?.href ?? "/aprender"))}>{pending ? "Guardando…" : next ? "Completar y seguir" : "Completar clase"}</button>
            {next && <ButtonLink kind="secondary" href={next.href}>Saltar</ButtonLink>}</>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-danger">{error.message}</p>}
    </div>
  );
}

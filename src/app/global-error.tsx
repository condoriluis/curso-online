"use client";
import "./globals.css";
import { buttonClass } from "@/ui/kit";

/** Última red: aparece si falla hasta el marco del sitio, por ejemplo sin base de datos. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="es"><body><main className="wrap py-24" role="alert">
      <title>No pudimos cargar el sitio</title>
      <h1 className="text-4xl sm:text-5xl">No pudimos cargar el sitio</h1>
      <p className="mt-3 text-lg text-soft">El problema es nuestro. Vuelve a intentarlo en un momento.</p>
      <button className={`${buttonClass()} mt-7`} onClick={reset}>Reintentar</button>
    </main></body></html>
  );
}

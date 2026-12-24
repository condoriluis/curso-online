"use client";
import { buttonClass } from "@/ui/kit";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap py-24" role="alert">
      <h1 className="text-4xl sm:text-5xl">No pudimos cargar esta página</h1>
      <p className="mt-3 text-lg text-soft">El problema es nuestro. Vuelve a intentarlo en un momento.</p>
      <button className={`${buttonClass()} mt-7`} onClick={reset}>Reintentar</button>
    </div>
  );
}

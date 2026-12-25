"use client";
import { useState } from "react";

export function CopyCode({ code }: { code: string }) {
  const [state, setState] = useState("Copiar");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("Copiado");
    } catch {
      setState("No se pudo copiar");
    }
  };
  return (
    <>
      <button type="button" className="min-h-9 shrink-0 cursor-pointer rounded-sm px-3 font-semibold text-action hover:bg-tint" onClick={copy}>{state}<span className="sr-only"> código</span></button>
      <span role="status" className="sr-only">{state === "Copiar" ? "" : state}</span>
    </>
  );
}

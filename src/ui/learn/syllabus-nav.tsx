"use client";
import { type ReactNode, useEffect, useRef } from "react";

/** Temario con desplazamiento propio: al abrir una clase, la deja a la vista sin mover la página. */
export function SyllabusNav({ current, children }: { current: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = nav.current, link = box?.querySelector<HTMLElement>("[aria-current=page]");
    if (!box || !link) return;
    const top = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top + link.offsetHeight > box.clientHeight) box.scrollTop += top - box.clientHeight / 3;
  }, [current]);
  return <nav ref={nav} aria-label="Clases del curso" className="overflow-y-auto px-2 py-2">{children}</nav>;
}

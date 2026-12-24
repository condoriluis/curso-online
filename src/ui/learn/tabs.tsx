"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export function Tabs({ label, tabs }: { label: string; tabs: { id: string; title: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]!.id);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Los avisos enlazan a una pregunta concreta, que está dentro de una pestaña cerrada.
    const open = () => {
      const target = location.hash && document.getElementById(location.hash.slice(1));
      const panel = target && target.closest<HTMLElement>("[data-panel]");
      if (!panel) return;
      setActive(panel.dataset.panel!);
      requestAnimationFrame(() => target.scrollIntoView({ block: "center" }));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  function move(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === active);
    const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(tabs[next]!.id);
    (list.current?.children[next] as HTMLElement).focus();
  }
  return (
    <div>
      <div ref={list} role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line" onKeyDown={move}>
        {tabs.map((t) => <button key={t.id} type="button" role="tab" id={`pestana-${t.id}`} aria-controls={`panel-${t.id}`} aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1} onClick={() => setActive(t.id)} className="-mb-px whitespace-nowrap border-b-2 border-transparent py-3 font-semibold text-soft hover:text-ink aria-selected:border-action aria-selected:text-ink">{t.title}</button>)}
      </div>
      {tabs.map((t) => <div key={t.id} role="tabpanel" id={`panel-${t.id}`} data-panel={t.id} aria-labelledby={`pestana-${t.id}`} hidden={active !== t.id} className="pt-7">{t.content}</div>)}
    </div>
  );
}

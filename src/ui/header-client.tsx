"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { authClient } from "@/modules/auth/client";
import { setTheme } from "./theme";

const icon = "grid size-11 place-items-center rounded-md hover:bg-tint";

export function ThemeButton() {
  const [, start] = useTransition();
  return (
    <button
      className={icon}
      aria-label="Cambiar entre tema claro y oscuro"
      onClick={() => {
        const root = document.documentElement;
        const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
        root.dataset.theme = dark ? "light" : "dark";
        start(() => setTheme(dark ? "light" : "dark"));
      }}
    >
      <Moon aria-hidden className="size-5 dark:hidden" />
      <Sun aria-hidden className="hidden size-5 dark:block" />
    </button>
  );
}

export function SignOut({ className }: { className?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"" | "busy" | "error">("");
  return (
    <button
      className={className}
      disabled={state === "busy"}
      onClick={async () => {
        setState("busy");
        const { error } = await authClient.signOut();
        if (error) return setState("error");
        router.replace("/");
        router.refresh();
      }}
    >
      {state === "error" ? "No se pudo cerrar. Reintentar" : "Cerrar sesión"}
    </button>
  );
}

export function MobileMenu({ links, signedIn }: { links: { href: string; label: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  return (
    <div className="lg:hidden">
      <button ref={button} className={icon} aria-expanded={open} aria-controls="menu-movil" aria-label={open ? "Cerrar menú" : "Abrir menú"} onClick={() => setOpen(!open)}>
        {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
      </button>
      <nav id="menu-movil" hidden={!open} aria-label="Menú" className="absolute inset-x-0 top-full z-20 border-b border-line bg-panel">
        <ul className="wrap py-2">
          {links.map((l) => (
            <li key={l.href} className="border-b border-line last:border-0">
              <Link href={l.href} aria-current={path === l.href ? "page" : undefined} onClick={() => setOpen(false)} className="block py-3.5 text-lg font-medium">{l.label}</Link>
            </li>
          ))}
          {signedIn && <li><SignOut className="py-3.5 text-lg font-medium text-soft" /></li>}
        </ul>
      </nav>
    </div>
  );
}

export function SideNav({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto border-b border-line lg:mx-0 lg:border-b-0 lg:border-r">
      <ul className="flex gap-1 pb-2 lg:sticky lg:top-6 lg:flex-col lg:pr-6">
        {links.map((l, i) => {
          const current = i === 0 ? path === l.href : path.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link href={l.href} aria-current={current ? "page" : undefined} className="block whitespace-nowrap rounded-md px-3 py-2.5 font-medium text-soft hover:text-ink aria-[current=page]:bg-tint aria-[current=page]:text-action">{l.label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

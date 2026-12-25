"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { BookOpen, ChartColumn, ChevronDown, CircleUser, Flag, Landmark, LayoutDashboard, Menu, MessageCircleQuestion, Moon, PanelsTopLeft, QrCode, ReceiptText, RefreshCw, ScrollText, Shapes, ShieldCheck, Sun, TicketPercent, UserPlus, Users, X } from "lucide-react";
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

/** Secciones de un mismo objeto, por ejemplo un curso en edición. */
export function SectionTabs({ links, label }: { links: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="-mb-px overflow-x-auto">
      <ul className="flex gap-7">{links.map((l, i) => (
        <li key={l.href}><Link href={l.href} aria-current={(i ? path.startsWith(l.href) : path === l.href) ? "page" : undefined} className="flex min-h-12 items-center whitespace-nowrap border-b-3 border-transparent font-semibold text-soft hover:text-ink aria-[current=page]:border-action aria-[current=page]:text-action">{l.label}</Link></li>
      ))}</ul>
    </nav>
  );
}

const icons = { resumen: LayoutDashboard, pedidos: ReceiptText, suscripciones: RefreshCw, cupones: TicketPercent, retiros: Landmark, reportes: ChartColumn, cursos: BookOpen, categorias: Shapes, usuarios: Users, solicitudes: UserPlus, moderacion: Flag, contenido: PanelsTopLeft, cobros: QrCode, auditoria: ScrollText, preguntas: MessageCircleQuestion, perfil: CircleUser, seguridad: ShieldCheck };
export type NavGroup = { title?: string; links: { href: string; label: string; icon: keyof typeof icons; count?: number }[] };

/** El icono late mientras llega la página: confirma el clic sin mover nada. */
function NavIcon({ name }: { name: keyof typeof icons }) {
  const Icon = icons[name], { pending } = useLinkStatus();
  return <Icon aria-hidden className={`size-5 shrink-0 ${pending ? "motion-safe:animate-pulse text-action" : ""}`} />;
}

export function SideNav({ groups, label }: { groups: NavGroup[]; label: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const all = groups.flatMap((g) => g.links), home = all[0]!;
  const current = all.find((l) => l !== home && (path === l.href || path.startsWith(`${l.href}/`))) ?? home;
  return (
    <nav aria-label={label} className="border-b border-line lg:border-b-0 lg:border-r lg:bg-band">
      <button aria-expanded={open} aria-controls="menu-panel" onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 px-[clamp(1.125rem,4vw,2.5rem)] font-semibold lg:hidden">
        <NavIcon name={current.icon} />{current.label}<ChevronDown aria-hidden className={`ml-auto size-5 ${open ? "rotate-180" : ""}`} /><span className="sr-only">Cambiar de sección</span>
      </button>
      <div id="menu-panel" className={`${open ? "" : "max-lg:hidden"} space-y-5 px-3 pb-5 lg:sticky lg:top-0 lg:max-h-dvh lg:overflow-y-auto lg:py-8 lg:pl-5`}>
        {groups.map((g, i) => (
          <div key={i}>
            {g.title && <p className="mb-1 px-3 text-sm text-soft">{g.title}</p>}
            <ul className="space-y-0.5">{g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={l === current ? "page" : undefined} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-md px-3 font-medium hover:bg-tint aria-[current=page]:bg-action aria-[current=page]:text-on-action">
                  <NavIcon name={l.icon} />{l.label}
                  {l.count ? <span className="num ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-progress px-1.5 text-xs font-bold text-page"><span className="sr-only">, por atender: </span>{l.count}</span> : null}
                </Link>
              </li>
            ))}</ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

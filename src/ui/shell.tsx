import Link from "next/link";
import type { ReactNode } from "react";
import { canTeach, isAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { Bell } from "lucide-react";
import { unreadNotices } from "@/modules/learning/queries";
import { ButtonLink } from "./kit";
import { MobileMenu, SideNav, SignOut, ThemeButton } from "./header-client";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 text-action" stroke="currentColor" strokeWidth="2.4"><path d="M1 4h4M9 4h14M1 12h4M9 12h14M1 20h4M9 20h8" /></svg>
      Curso Online
    </Link>
  );
}

export async function Header() {
  const user = await currentUser();
  const nav = [{ href: "/cursos", label: "Cursos" }, ...(canTeach(user) ? [] : [{ href: "/ensenar", label: "Enseñar" }])];
  const unread = user ? await unreadNotices(user.id) : 0;
  const own = user
    ? [...(isAdmin(user) ? [{ href: "/admin", label: "Administrar" }] : []), ...(canTeach(user) ? [{ href: "/instructor", label: "Panel de instructor" }] : []), { href: "/aprender", label: "Mi aprendizaje" }, { href: "/cuenta", label: "Mi cuenta" }]
    : [{ href: "/ingresar", label: "Ingresar" }, { href: "/registro", label: "Crear cuenta" }];
  const item = "px-3 py-2.5 font-medium hover:text-action";
  return (
    <header className="relative border-b border-line bg-panel">
      <div className="wrap flex h-17 items-center gap-2">
        <Logo />
        <nav aria-label="Principal" className="ml-6 hidden flex-1 items-center lg:flex">
          {nav.map((l) => <Link key={l.href} href={l.href} className={item}>{l.label}</Link>)}
          <span className="flex-1" />
          {user ? (
            <>
              {own.map((l) => <Link key={l.href} href={l.href} className={item}>{l.label}</Link>)}
              <SignOut className={`${item} text-soft`} />
            </>
          ) : (
            <>
              <Link href="/ingresar" className={item}>Ingresar</Link>
              <ButtonLink small href="/registro" className="ml-2">Crear cuenta</ButtonLink>
            </>
          )}
        </nav>
        <span className="flex-1 lg:hidden" />
        {user && <Link href="/avisos" aria-label={unread ? `Avisos, ${unread} sin leer` : "Avisos"} className="num relative grid size-11 place-items-center rounded-md hover:bg-tint"><Bell aria-hidden className="size-5" />{unread > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-progress px-1 text-xs font-bold text-page">{unread > 99 ? "99+" : unread}</span>}</Link>}
        <ThemeButton />
        <MobileMenu links={[...nav, ...own]} signedIn={Boolean(user)} />
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-10 gap-y-5 py-9">
        <Logo />
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-soft">
          <li><Link className="hover:text-action" href="/cursos">Cursos</Link></li>
          <li><Link className="hover:text-action" href="/ensenar">Enseñar</Link></li>
          <li><Link className="hover:text-action" href="/certificados">Verificar certificado</Link></li>
          <li><Link className="hover:text-action" href="/cuenta">Mi cuenta</Link></li>
        </ul>
      </div>
    </footer>
  );
}

export function PanelLayout({ links, label, children }: { links: { href: string; label: string }[]; label: string; children: ReactNode }) {
  return (
    <div className="wrap grid gap-8 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 lg:py-12">
      <SideNav links={links} label={label} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

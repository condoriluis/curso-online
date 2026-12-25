import Link from "next/link";
import type { ReactNode } from "react";
import { canTeach, isAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { Bell, ShoppingCart } from "lucide-react";
import { unreadNotices } from "@/modules/learning/queries";
import { cartCount, plansOnSale } from "@/modules/sales/queries";
import { publicPages, site } from "@/modules/site/queries";
import { networks, whatsappUrl } from "@/modules/site/settings";
import { ButtonLink } from "./kit";
import { Strip } from "./weave";
import { MobileMenu, SideNav, type NavGroup, SignOut, ThemeButton } from "./header-client";

/** La L de Lucho y el signo de la terminal, en puntos como los tejidos. Mismo dibujo que public/icon.svg. */
const Mark = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 20 20" shapeRendering="crispEdges" className={`cover shrink-0 rounded-md ${className}`} data-tone="0">
    <path fill="#fff" d="M4 3h3v11h9v3H4z" /><path fill="#ffb81c" d="M9 3h2v2h2v2h2v2h-2v2h-2v2H9v-2h2V9h2V7h-2V5H9z" />
  </svg>
);

export async function Logo() {
  const { name, logoId } = await site();
  return (
    <Link href="/" className="flex items-center gap-2 whitespace-nowrap font-display text-lg font-bold sm:gap-2.5 sm:text-xl tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element -- tamaño fijo y ya reducido al subirlo */}
      {logoId ? <img src={`/api/marca?v=${logoId}`} alt="" className="max-h-9 max-w-24" /> : <Mark className="size-9" />}
      <span className="max-w-[11rem] truncate sm:max-w-none">{name}</span>
    </Link>
  );
}

export async function Header() {
  const user = await currentUser();
  const [plans, cart] = await Promise.all([plansOnSale(), user ? cartCount(user.id) : 0]);
  const nav = [{ href: "/cursos", label: "Cursos" }, ...(plans.length ? [{ href: "/planes", label: "Planes" }] : []), ...(canTeach(user) ? [] : [{ href: "/ensenar", label: "Enseñar" }])];
  const unread = user ? await unreadNotices(user.id) : 0;
  const own = user
    ? [...(isAdmin(user) ? [{ href: "/admin", label: "Administrar" }] : []), ...(canTeach(user) ? [{ href: "/instructor", label: "Panel de instructor" }] : []), { href: "/aprender", label: "Mi aprendizaje" }, { href: "/cuenta", label: "Mi cuenta" }]
    : [{ href: "/ingresar", label: "Ingresar" }, { href: "/registro", label: "Crear cuenta" }];
  const item = "px-3 py-2.5 font-medium hover:text-action";
  return (
    <header className="relative border-b border-line bg-panel">
      <div className="wrap flex h-17 items-center sm:gap-2">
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
        {cart > 0 && <Link href="/carrito" aria-label={`Carrito, ${cart}`} className="num relative grid size-11 place-items-center rounded-md hover:bg-tint"><ShoppingCart aria-hidden className="size-5" /><span aria-hidden className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-action px-1 text-xs font-bold text-on-action">{cart}</span></Link>}
        {user && <Link href="/avisos" aria-label={unread ? `Avisos, ${unread} sin leer` : "Avisos"} className="num relative grid size-11 place-items-center rounded-md hover:bg-tint"><Bell aria-hidden className="size-5" />{unread > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-progress px-1 text-xs font-bold text-page">{unread > 99 ? "99+" : unread}</span>}</Link>}
        <ThemeButton />
        <MobileMenu links={[...nav, ...own]} signedIn={Boolean(user)} />
      </div>
    </header>
  );
}

export async function Footer() {
  const [s, pages] = await Promise.all([site(), publicPages()]);
  const social = Object.entries(networks).filter(([k]) => s[k as keyof typeof networks]);
  const item = "hover:text-white hover:underline hover:underline-offset-4";
  return (
    <footer className="night mt-24">
      <div className="cover" data-tone="0"><Strip seed="fachada" tone={0} className="h-6 sm:h-8" /></div>
      <div className="wrap flex flex-wrap items-start justify-between gap-x-10 gap-y-8 py-12">
        <div className="max-w-sm"><Logo /><p className="mt-4 text-white/80">{s.description}</p>{(s.whatsapp || s.email) && <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1">{s.whatsapp && <a className="underline underline-offset-4" href={whatsappUrl(s.whatsapp)} rel="noopener noreferrer">Escríbenos por WhatsApp</a>}{s.email && <a className="break-all underline underline-offset-4" href={`mailto:${s.email}`}>{s.email}</a>}</p>}</div>
        <ul className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-white/85 sm:grid-cols-3">
          <li><Link className={item} href="/cursos">Cursos</Link></li>
          <li><Link className={item} href="/ensenar">Enseñar</Link></li>
          <li><Link className={item} href="/certificados">Verificar certificado</Link></li>
          <li><Link className={item} href="/cuenta">Mi cuenta</Link></li>
          {pages.map((p) => <li key={p.slug}><Link className={item} href={`/${p.slug}`}>{p.title}</Link></li>)}
          {social.map(([k, label]) => <li key={k}><a className={item} href={s[k as keyof typeof networks]} rel="noopener noreferrer">{label}</a></li>)}
        </ul>
      </div>
    </footer>
  );
}

export function PanelLayout({ groups, label, children }: { groups: NavGroup[]; label: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[90rem] lg:-mb-24 lg:min-h-[calc(100dvh-4.25rem)] lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <SideNav groups={groups} label={label} />
      <div className="min-w-0 px-[clamp(1.125rem,4vw,3.5rem)] py-8 lg:py-10">{children}</div>
    </div>
  );
}

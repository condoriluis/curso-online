import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdmin } from "@/modules/auth/session";
import { pendingNow } from "@/modules/admin/queries";
import type { NavGroup } from "@/ui/header-client";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { title: { default: "Administrar", template: "%s | Administrar" }, robots: { index: false } };

export default async function Layout({ children }: { children: ReactNode }) {
  // Cada página repite la comprobación: el diseño no se vuelve a ejecutar al navegar.
  await requireAdmin();
  const pending = await pendingNow(), count = (path: string) => pending.filter((p) => p.href.split("?")[0] === path).reduce((s, p) => s + p.n, 0);
  const link = (href: string, label: string, icon: NavGroup["links"][number]["icon"]) => ({ href, label, icon, count: count(href) });
  return (
    <PanelLayout label="Administración" groups={[
      { links: [link("/admin", "Resumen", "resumen")] },
      { title: "Ventas", links: [link("/admin/pedidos", "Pedidos", "pedidos"), link("/admin/suscripciones", "Suscripciones", "suscripciones"), link("/admin/cupones", "Cupones", "cupones"), link("/admin/retiros", "Retiros", "retiros"), link("/admin/reportes", "Reportes", "reportes")] },
      { title: "Academia", links: [link("/admin/cursos", "Cursos", "cursos"), link("/admin/categorias", "Categorías", "categorias"), link("/admin/usuarios", "Usuarios", "usuarios"), link("/admin/instructores", "Solicitudes", "solicitudes"), link("/admin/moderacion", "Moderación", "moderacion")] },
      { title: "Sitio", links: [link("/admin/contenido", "Contenido", "contenido"), link("/admin/ajustes", "Cobros", "cobros"), link("/admin/auditoria", "Auditoría", "auditoria")] },
    ]}>{children}</PanelLayout>
  );
}

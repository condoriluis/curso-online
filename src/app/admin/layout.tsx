import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdmin } from "@/modules/auth/session";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { title: { default: "Administrar", template: "%s | Administrar" }, robots: { index: false } };

const links = [["/admin", "Resumen"], ["/admin/usuarios", "Usuarios"], ["/admin/instructores", "Solicitudes"], ["/admin/cursos", "Cursos"], ["/admin/pedidos", "Pedidos"], ["/admin/suscripciones", "Suscripciones"], ["/admin/cupones", "Cupones"], ["/admin/retiros", "Retiros"], ["/admin/reportes", "Reportes"], ["/admin/moderacion", "Moderación"], ["/admin/contenido", "Contenido"], ["/admin/ajustes", "Cobros"], ["/admin/categorias", "Categorías"], ["/admin/auditoria", "Auditoría"]].map(([href, label]) => ({ href: href!, label: label! }));

export default async function Layout({ children }: { children: ReactNode }) {
  // Cada página repite la comprobación: el diseño no se vuelve a ejecutar al navegar.
  await requireAdmin();
  return <PanelLayout label="Administración" links={links}>{children}</PanelLayout>;
}

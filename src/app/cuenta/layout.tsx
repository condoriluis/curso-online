import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <PanelLayout label="Mi cuenta" groups={[{ links: [{ href: "/cuenta", label: "Perfil", icon: "perfil" }, { href: "/cuenta/seguridad", label: "Seguridad", icon: "seguridad" }, { href: "/cuenta/suscripcion", label: "Suscripción", icon: "suscripciones" }, { href: "/pedidos", label: "Pedidos", icon: "pedidos" }] }]}>{children}</PanelLayout>;
}

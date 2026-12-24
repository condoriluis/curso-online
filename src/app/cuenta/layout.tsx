import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <PanelLayout label="Mi cuenta" links={[{ href: "/cuenta", label: "Perfil" }, { href: "/cuenta/seguridad", label: "Seguridad" }, { href: "/cuenta/suscripcion", label: "Suscripción" }, { href: "/pedidos", label: "Pedidos" }]}>{children}</PanelLayout>;
}

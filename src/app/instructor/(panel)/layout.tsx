import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { title: { default: "Panel de instructor", template: "%s | Instructor" }, robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <PanelLayout label="Instructor" links={[{ href: "/instructor", label: "Mis cursos" }, { href: "/instructor/alumnos", label: "Alumnos" }, { href: "/instructor/preguntas", label: "Preguntas" }, { href: "/instructor/ganancias", label: "Ganancias" }, { href: "/instructor/perfil", label: "Perfil público" }]}>{children}</PanelLayout>;
}

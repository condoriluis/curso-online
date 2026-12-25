import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelLayout } from "@/ui/shell";

export const metadata: Metadata = { title: { default: "Panel de instructor", template: "%s | Instructor" }, robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <PanelLayout label="Instructor" groups={[{ links: [{ href: "/instructor", label: "Mis cursos", icon: "cursos" }, { href: "/instructor/alumnos", label: "Alumnos", icon: "usuarios" }, { href: "/instructor/preguntas", label: "Preguntas", icon: "preguntas" }, { href: "/instructor/ganancias", label: "Ganancias", icon: "retiros" }, { href: "/instructor/perfil", label: "Perfil público", icon: "perfil" }] }]}>{children}</PanelLayout>;
}

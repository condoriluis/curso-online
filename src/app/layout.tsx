import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { env } from "@/env";
import { Footer, Header } from "@/ui/shell";

export async function generateMetadata(): Promise<Metadata> {
  await cookies();
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: "Curso Online: aprende construyendo", template: "%s | Curso Online" },
    description: "Cursos en español para aprender con proyectos, a tu ritmo y con instructores que responden.",
    openGraph: { siteName: "Curso Online", locale: "es", type: "website" },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get("tema")?.value;
  return (
    // El botón de tema cambia data-theme en el navegador antes de guardar la preferencia.
    <html lang="es" data-theme={theme === "dark" || theme === "light" ? theme : undefined} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-30 focus:rounded-md focus:bg-action focus:px-4 focus:py-2 focus:text-on-action">Ir al contenido</a>
        <Header />
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

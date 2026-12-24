import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import "./globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { env } from "@/env";
import { brandCss } from "@/modules/site/color";
import { site } from "@/modules/site/queries";
import { Footer, Header } from "@/ui/shell";

export async function generateMetadata(): Promise<Metadata> {
  await cookies();
  const s = await site();
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: `${s.name}: aprende construyendo`, template: `%s | ${s.name}` },
    description: s.description,
    icons: { icon: s.logoId ? `/api/marca?v=${s.logoId}` : "/icon.svg" },
    openGraph: { siteName: s.name, locale: "es", type: "website" },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get("tema")?.value;
  const css = brandCss((await site()).color);
  return (
    // El botón de tema cambia data-theme en el navegador antes de guardar la preferencia.
    <html lang="es" data-theme={theme === "dark" || theme === "light" ? theme : undefined} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
        <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-30 focus:rounded-md focus:bg-action focus:px-4 focus:py-2 focus:text-on-action">Ir al contenido</a>
        <Header />
        <main id="contenido" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

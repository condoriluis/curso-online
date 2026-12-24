import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleEnabled } from "@/modules/auth/auth";
import { safeNext } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { publicPages } from "@/modules/site/queries";
import { SignUp } from "@/ui/auth-forms";
import { Notice } from "@/ui/kit";
import { AuthFrame } from "@/ui/weave";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await currentUser()) redirect(next);
  const legal = (await publicPages()).filter((p) => p.slug === "terminos" || p.slug === "privacidad");
  return (
    <AuthFrame>
      <h1 className="mb-7 text-4xl">Crear cuenta</h1>
      {params.error && <div className="mb-5"><Notice ok={false}>No se pudo completar el acceso. Si administras el sitio, ingresa con correo y contraseña.</Notice></div>}
      <SignUp next={next} google={googleEnabled()} legal={legal} />
    </AuthFrame>
  );
}

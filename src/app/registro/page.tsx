import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleEnabled } from "@/modules/auth/auth";
import { safeNext } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { SignUp } from "@/ui/auth-forms";
import { Notice } from "@/ui/kit";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await currentUser()) redirect(next);
  return (
    <div className="wrap max-w-lg py-14">
      <h1 className="mb-7 text-4xl">Crear cuenta</h1>
      {params.error && <div className="mb-5"><Notice ok={false}>No se pudo completar el acceso. Si administras el sitio, ingresa con correo y contraseña.</Notice></div>}
      <SignUp next={next} google={googleEnabled()} />
    </div>
  );
}

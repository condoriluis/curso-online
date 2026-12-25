import type { Metadata } from "next";
import { ResetPassword } from "@/ui/auth-forms";
import { ButtonLink, Notice } from "@/ui/kit";
import { AuthFrame } from "@/ui/weave";

// El enlace lleva un código secreto: no debe viajar a otros sitios.
export const metadata: Metadata = { title: "Contraseña nueva", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthFrame>
      <h1 className="mb-7 text-4xl">Contraseña nueva</h1>
      {typeof token === "string" ? <ResetPassword token={token} /> : <div className="space-y-5"><Notice ok={false}>El enlace venció o ya se usó.</Notice><ButtonLink href="/recuperar">Pedir otro enlace</ButtonLink></div>}
    </AuthFrame>
  );
}

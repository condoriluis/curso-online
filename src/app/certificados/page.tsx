import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { normalizeCode } from "@/modules/learning/rules";
import { buttonClass, Field, PageTitle } from "@/ui/kit";

export const metadata: Metadata = { title: "Verificar un certificado", description: "Comprueba si un certificado de esta academia es auténtico." };

export default async function Verify({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const { codigo } = await searchParams;
  const code = typeof codigo === "string" ? normalizeCode(codigo) : "";
  if (code) redirect(`/certificados/${code}`);
  return (
    <div className="wrap py-12 lg:py-16">
      <PageTitle title="Verificar un certificado">El código está en la esquina inferior izquierda del documento.</PageTitle>
      <form className="max-w-md space-y-5"><Field label="Código" name="codigo" required autoComplete="off" placeholder="XXXX-XXXX-XXXX" /><button className={buttonClass()}>Verificar</button></form>
    </div>
  );
}

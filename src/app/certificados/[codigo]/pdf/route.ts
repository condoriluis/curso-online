import { env } from "@/env";
import { db } from "@/modules/db";
import { site } from "@/modules/site/queries";
import { certificatePdf } from "@/modules/learning/certificate";
import { normalizeCode } from "@/modules/learning/rules";

export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const c = await db.certificate.findUnique({ where: { code: normalizeCode((await params).codigo) } });
  if (!c) return new Response("No encontrado", { status: 404 });
  if (c.revokedAt) return new Response("Este certificado fue revocado.", { status: 410 });
  const pdf = await certificatePdf(c, `${env().APP_URL}/certificados/${c.code}`, await site());
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="certificado-${c.code}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}

import { canUseAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { serve } from "@/modules/storage/files";

/** El QR de cobro lo ve quien tiene cuenta; un comprobante, solo su dueño y administración. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = [await params, await currentUser()];
  const file = user && (await db.upload.findUnique({ where: { id } }));
  if (!file || !(file.kind === "PAYMENT_QR" || file.ownerId === user.id || canUseAdmin(user))) return new Response("No encontrado", { status: 404 });
  const extension = file.mime === "application/pdf" ? "pdf" : "webp";
  // El PDF lo escribió otra persona: se descarga en lugar de abrirse dentro del sitio.
  return serve(id, request, { "Content-Type": file.mime, "Content-Disposition": `${extension === "pdf" ? "attachment" : "inline"}; filename="${file.kind === "RECEIPT" ? "comprobante" : "qr"}.${extension}"`, "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, no-store" });
}

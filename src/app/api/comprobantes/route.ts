import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { env } from "@/env";
import { canUseAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { RuleError } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { cleanReference, NEEDS_REFERENCE, setPaymentQr, submitReceipt } from "@/modules/sales/service";
import { append, FileError, finish, readHead, remove, sniff } from "@/modules/storage/files";

const LIMIT = 8 * 1024 ** 2;
/** Procesar una imagen cuesta memoria: una a la vez por persona. */
const busy = new Set<string>();

/** Recibe el comprobante de un pedido (?pedido=) o, sin pedido, el QR de cobro que sube administración. */
export async function POST(request: Request) {
  const reply = (error: string, status: number) => Response.json({ error }, { status });
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return reply("Pedido no permitido.", 403);
  const user = await currentUser();
  if (!user) return reply("Tu sesión terminó. Ingresa en otra pestaña y vuelve a intentarlo.", 401);
  const query = new URL(request.url).searchParams;
  const number = query.get("pedido"), reference = (query.get("operacion") ?? "").slice(0, 200);
  if (!number && !canUseAdmin(user)) return reply("No tienes permiso para esto.", 403);
  // Antes de guardar nada: solo sube archivos quien tiene un pedido que pagar.
  if (number) {
    const order = await db.order.findFirst({ where: { number, userId: user.id, status: { in: ["PENDING", "EXPIRED"] } }, select: { payments: { select: { status: true } } } });
    if (!order) return reply("Este pedido no espera un pago.", 404);
    if (order.payments.length >= 5 || order.payments.some((p) => p.status === "IN_REVIEW")) return reply("Ya recibimos comprobantes de este pedido.", 422);
    if (cleanReference(reference).length < 4) return reply(NEEDS_REFERENCE, 422);
  }
  if (!request.body) return reply("Elige un archivo.", 400);
  if (busy.has(user.id)) return reply("Todavía estamos guardando tu archivo anterior.", 429);
  busy.add(user.id);
  const id = crypto.randomUUID();
  let keep = false;
  try {
    const size = await append(id, request.body as Parameters<typeof append>[1], 0, LIMIT).catch((e) => { throw e instanceof FileError ? new FileError("El archivo supera el límite de 8 MB.", 413) : e; });
    if (!size) throw new FileError("El archivo está vacío.");
    const found = sniff(await readHead(id));
    const pdf = found === "application/pdf";
    if (!found?.startsWith("image/") && !(pdf && number)) throw new FileError(number ? "Usa una foto o captura en JPG, PNG o WebP, o un PDF." : "Usa una imagen JPG, PNG o WebP.");
    let hash = "";
    // Volver a codificar la imagen quita la ubicación y cualquier contenido oculto. El QR se guarda sin pérdida.
    const finalSize = await finish(id, async (file) => {
      const original = await readFile(file);
      hash = createHash("sha256").update(original).digest("hex");
      if (pdf) return original;
      return sharp(original, { limitInputPixels: 50_000_000 }).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp(number ? { quality: 85 } : { lossless: true }).toBuffer()
        .catch(() => { throw new FileError("No pudimos leer la imagen. Prueba con otra."); });
    });
    const file = { id, mime: pdf ? "application/pdf" : "image/webp", size: finalSize, hash };
    if (number) await submitReceipt(db, user, number, reference, file);
    else await setPaymentQr(db, user, file);
    keep = true;
    return Response.json({ done: true });
  } catch (e) {
    if (e instanceof FileError) return reply(e.message, e.status);
    if (e instanceof RuleError) return reply(e.message, 422);
    if (request.signal.aborted) return reply("Subida interrumpida.", 400);
    console.error("Falló la subida de un comprobante", e);
    return reply("No pudimos guardar el archivo. Vuelve a intentarlo.", 500);
  } finally {
    busy.delete(user.id);
    if (!keep) await remove([id]);
  }
}

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { env } from "@/env";
import { currentUser } from "@/modules/auth/session";
import { attachAsset, canEdit, RuleError, type Slot } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { toVtt } from "@/modules/storage/captions";
import { append, checkType, FileError, finish, partialSize, pendingBytes, readHead, remove } from "@/modules/storage/files";

const MB = 1024 ** 2;

function readSlot(q: URLSearchParams): Slot {
  const kind = q.get("tipo"), lessonId = q.get("clase") ?? "";
  if (kind === "cover" || kind === "trailer") return { kind };
  if ((kind === "resource" || kind === "captions") && lessonId) return { kind, lessonId };
  if (kind === "video" && lessonId) return { kind, lessonId, durationSec: Math.min(60_000, Math.max(0, Math.round(Number(q.get("duracion"))) || 0)) };
  throw new FileError("Pedido no válido.");
}

const cleanName = (raw: string | null) => {
  let name = "archivo";
  try { name = decodeURIComponent(raw ?? name); } catch { /* nombre mal codificado: se usa el genérico */ }
  return name.replace(/[\u0000-\u001f\u007f/\\]/g, "").trim().slice(-150) || "archivo";
};

const hash = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex");

/**
 * Recibe un archivo por partes: cada petición lleva "desde" y "total". Si el servidor tiene otra cantidad,
 * responde 409 con la posición correcta y el navegador continúa desde ahí.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const reply = (error: string, status: number, extra = {}) => Response.json({ error, ...extra }, { status });
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return reply("Pedido no permitido.", 403);
  const user = await currentUser();
  if (!user) return reply("Tu sesión terminó. Ingresa en otra pestaña y vuelve a intentarlo.", 401);
  const { id: courseId } = await params;
  const query = new URL(request.url).searchParams;
  const offset = Number(query.get("desde")), total = Number(query.get("total")), upload = query.get("subida") ?? "";
  // El identificador incluye a la persona y al curso: nadie puede continuar una subida ajena.
  const owner = hash(user.id).slice(0, 16);
  const assetId = `${owner}-${hash(user.id, courseId, upload).slice(0, 32)}`;
  let discard = false;
  try {
    const slot = readSlot(query);
    if (!/^[\w-]{16,64}$/.test(upload) || !Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(total) || total < 0 || !request.body) throw new FileError("Pedido no válido.");
    if (!total) throw new FileError("El archivo está vacío.");
    const course = await db.course.findUnique({ where: { id: courseId }, select: { status: true, instructors: { select: { userId: true, isOwner: true } } } });
    if (!course || !canEdit(user, course)) return reply("No encontramos ese curso o no puedes editarlo.", 404);
    if (course.status === "IN_REVIEW") return reply("El curso está en revisión. Retíralo de la revisión para editarlo.", 423);
    // La respuesta final pudo perderse en el camino: repetir la última parte no duplica nada.
    if (await db.asset.count({ where: { id: assetId } })) return Response.json({ done: true });

    const kind = slot.kind === "cover" ? "IMAGE" : slot.kind === "resource" || slot.kind === "captions" ? "FILE" : "VIDEO";
    const limit = slot.kind === "captions" ? 2 : { IMAGE: 10, FILE: 100, VIDEO: env().MAX_VIDEO_MB }[kind];
    if (total > limit * MB) return reply(`El archivo supera el límite de ${limit} MB.`, 413);
    const used = await db.asset.aggregate({ where: { ownerId: user.id }, _sum: { size: true } });
    if (Number(used._sum.size ?? 0) + (await pendingBytes(owner, assetId)) + total > env().INSTRUCTOR_QUOTA_GB * 1024 ** 3) return reply("Este archivo no cabe en tu espacio. Elimina videos o materiales que ya no uses.", 413);

    const have = await partialSize(assetId);
    if (offset !== 0 && offset !== have) return reply("Se retoma la subida.", 409, { offset: have });
    const size = await append(assetId, request.body as Parameters<typeof append>[1], offset, total);

    discard = true;
    const name = cleanName(request.headers.get("x-file-name"));
    let mime = checkType(kind, name, await readHead(assetId));
    if (size < total) return Response.json({ offset: size });

    // Volver a codificar reduce el peso y elimina ubicación y otros datos ocultos de la foto.
    const cover = (file: string) => sharp(file, { limitInputPixels: 50_000_000 }).rotate().resize(1280, 800, { fit: "cover", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
      .catch(() => { throw new FileError("No pudimos leer la imagen. Prueba con otra."); });
    const finalSize = await finish(assetId, kind === "IMAGE" ? cover : slot.kind === "captions" ? async (file) => toVtt(await readFile(file)) : undefined);
    if (slot.kind === "captions") mime = "text/vtt; charset=utf-8";
    if (kind === "IMAGE") mime = "image/webp";
    const old = await attachAsset(db, user, courseId, slot, { id: assetId, name, mime, size: finalSize });
    discard = false;
    await remove(old);
    return Response.json({ done: true });
  } catch (e) {
    if (discard) await remove([assetId]);
    if (e instanceof FileError) return reply(e.message, e.status);
    if (e instanceof RuleError) return reply(e.message, 422);
    // Lo ya recibido se conserva para poder retomar.
    if (request.signal.aborted) return reply("Subida interrumpida.", 400);
    console.error("Falló la subida de un archivo", e);
    return reply("No pudimos guardar el archivo. Vuelve a intentarlo.", 500);
  }
}

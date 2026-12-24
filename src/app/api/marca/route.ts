import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { env } from "@/env";
import { canUseAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { site } from "@/modules/site/queries";
import { setLogo } from "@/modules/site/service";
import { append, FileError, finish, readHead, remove, serve, sniff } from "@/modules/storage/files";

/** Logo público. La dirección lleva su identificador, así que cambia con cada logo nuevo. */
export async function GET(request: Request) {
  const { logoId } = await site();
  if (!logoId || new URL(request.url).searchParams.get("v") !== logoId) return new Response("No encontrado", { status: 404 });
  return serve(logoId, request, { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" });
}

export async function POST(request: Request) {
  const reply = (error: string, status: number) => Response.json({ error }, { status });
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return reply("Pedido no permitido.", 403);
  const user = await currentUser();
  if (!user || !canUseAdmin(user)) return reply("No tienes permiso para esto.", 403);
  if (!request.body) return reply("Elige un archivo.", 400);
  const id = crypto.randomUUID();
  let keep = false;
  try {
    if (!(await append(id, request.body as Parameters<typeof append>[1], 0, 8 * 1024 ** 2))) throw new FileError("El archivo está vacío.");
    if (!sniff(await readHead(id))?.startsWith("image/")) throw new FileError("Usa una imagen JPG, PNG o WebP.");
    let hash = "";
    const size = await finish(id, async (file) => {
      const png = await sharp(await readFile(file), { limitInputPixels: 50_000_000 }).rotate().resize(512, 512, { fit: "inside", withoutEnlargement: true }).png().toBuffer().catch(() => { throw new FileError("No pudimos leer la imagen. Prueba con otra."); });
      hash = createHash("sha256").update(png).digest("hex");
      return png;
    });
    await setLogo(db, user, { id, mime: "image/png", size, hash });
    keep = true;
    return Response.json({ done: true });
  } catch (e) {
    if (e instanceof FileError) return reply(e.message, e.status);
    if (request.signal.aborted) return reply("Subida interrumpida.", 400);
    console.error("Falló la subida del logo", e);
    return reply("No pudimos guardar el archivo. Vuelve a intentarlo.", 500);
  } finally {
    if (!keep) await remove([id]);
  }
}

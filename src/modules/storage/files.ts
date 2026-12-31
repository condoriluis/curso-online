import { createWriteStream } from "node:fs";
import { mkdir, open, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ReadableStream as WebStream } from "node:stream/web";
import { env } from "@/env";

export class FileError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/** La carpeta queda fuera de "public": todo archivo se entrega tras comprobar el permiso. */
const root = () => path.resolve(/* turbopackIgnore: true */ env().STORAGE_DIR);
function place(id: string) {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) throw new FileError("Archivo no válido.");
  return path.join(root(), id);
}

const documents: Record<string, string> = { pdf: "application/pdf", zip: "application/zip", docx: "application/zip", xlsx: "application/zip", pptx: "application/zip", txt: "", md: "", csv: "", json: "", srt: "", vtt: "" };

/** Reconoce el tipo por el contenido: el nombre y el tipo que declara el navegador no son fiables. */
export function sniff(head: Buffer): string | null {
  const at = (offset: number, text: string) => head.subarray(offset, offset + text.length).toString("latin1") === text;
  if (at(0, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (at(0, "\xff\xd8\xff")) return "image/jpeg";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(4, "ftyp") && !at(8, "qt  ") && !at(8, "hei") && !at(8, "avif")) return "video/mp4";
  if (at(0, "\x1a\x45\xdf\xa3")) return "video/webm";
  if (at(0, "%PDF-")) return "application/pdf";
  if (at(0, "PK\x03\x04") || at(0, "PK\x05\x06")) return "application/zip";
  return null;
}

export function checkType(kind: "IMAGE" | "VIDEO" | "FILE", name: string, head: Buffer): string {
  const found = sniff(head);
  if (kind === "IMAGE") {
    if (found?.startsWith("image/")) return found;
    throw new FileError("Usa una imagen JPG, PNG o WebP.");
  }
  if (kind === "VIDEO") {
    if (found?.startsWith("video/")) return found;
    throw new FileError("Usa un video MP4 o WebM.");
  }
  const extension = name.toLowerCase().split(".").pop() ?? "";
  if (!Object.hasOwn(documents, extension)) throw new FileError("Formato no admitido. Usa PDF, ZIP, Word, Excel, PowerPoint o un archivo de texto.");
  const expected = documents[extension];
  if (expected ? found !== expected : found !== null || head.includes(0)) throw new FileError("El contenido no corresponde a la extensión del archivo.");
  return expected && extension === "pdf" ? expected : "application/octet-stream";
}

const partial = (id: string) => `${place(id)}.part`;
const writing = new Set<string>();

export const partialSize = (id: string) => stat(partial(id)).then((i) => i.size, () => 0);

/** Agrega una parte sin cargarla en memoria. Devuelve cuánto lleva guardado el archivo. */
export async function append(id: string, body: WebStream, offset: number, total: number) {
  if (writing.has(id)) throw new FileError("Todavía se está guardando la parte anterior.", 425);
  writing.add(id);
  try {
    await mkdir(root(), { recursive: true });
    let size = offset;
    const limit = new Transform({
      transform(chunk: Buffer, _, done) {
        size += chunk.length;
        done(size > total ? new FileError("El archivo cambió durante la subida.") : null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(body), limit, createWriteStream(partial(id), { flags: offset ? "a" : "w", mode: 0o600 }));
    return size;
  } finally {
    writing.delete(id);
  }
}

export async function readHead(id: string) {
  const handle = await open(partial(id));
  const head = Buffer.alloc(4096);
  const { bytesRead } = await handle.read(head, 0, head.length, 0).finally(() => handle.close());
  return head.subarray(0, bytesRead);
}

/** Da por terminada la subida. `transform` permite guardar otra versión, como una imagen reducida. */
export async function finish(id: string, transform?: (file: string) => Promise<Buffer>) {
  if (transform) await writeFile(partial(id), await transform(partial(id)));
  await rename(partial(id), place(id));
  return (await stat(place(id))).size;
}

/** Espacio de las subidas a medias de una persona. De paso borra las abandonadas hace más de un día. */
export async function pendingBytes(prefix: string, except: string) {
  let total = 0;
  for (const name of await readdir(root()).catch(() => [])) {
    if (!name.endsWith(".part")) continue;
    const info = await stat(path.join(root(), name)).catch(() => null);
    if (!info) continue;
    if (Date.now() - info.mtimeMs > 24 * 3600_000) await rm(path.join(root(), name), { force: true });
    else if (name.startsWith(prefix) && name !== `${except}.part`) total += info.size;
  }
  return total;
}

export async function remove(ids: string[]) {
  // Un fallo al borrar deja un archivo huérfano, pero no debe deshacer un cambio ya guardado.
  await Promise.all(ids.flatMap((id) => [rm(place(id), { force: true }), rm(`${place(id)}.part`, { force: true })])).catch((e) => console.error("No se pudo borrar un archivo", e));
}

/** El navegador declara para qué pide el archivo. Es un freno a la descarga directa, no un cifrado: hay programas que no envían la cabecera. */
export const isPlayer = (destination: string | null) => destination === null || destination === "video";

/** null si el rango no se puede cumplir; undefined si se pide el archivo completo. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | undefined {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return undefined;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? null : { start, end };
}

/** Lee solo cuando el reproductor pide más. Al cortar no queda ninguna lectura que entregue datos a una respuesta ya cerrada. */
async function* chunks(file: string, start: number, end: number) {
  const handle = await open(file);
  try {
    for (let at = start; at <= end;) {
      const { buffer, bytesRead } = await handle.read(Buffer.allocUnsafe(Math.min(64 * 1024, end - at + 1)), 0, null, at);
      if (!bytesRead) throw new Error("El archivo quedó más corto durante la entrega.");
      at += bytesRead;
      yield buffer.subarray(0, bytesRead);
    }
  } finally {
    await handle.close();
  }
}

export async function serve(id: string, request: Request, headers: Record<string, string>) {
  const file = place(id);
  const info = await stat(file).catch(() => null);
  if (!info) return new Response("No encontrado", { status: 404 });
  const range = parseRange(request.headers.get("range"), info.size);
  if (range === null) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  const parts = chunks(file, start, end);
  // El reproductor corta la descarga al adelantar: hay que cerrar el archivo.
  request.signal.addEventListener("abort", () => void parts.return().catch(() => {}));
  return new Response(WebStream.from(parts) as unknown as ReadableStream, {
    status: range ? 206 : 200,
    headers: { ...headers, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1), ...(range && { "Content-Range": `bytes ${start}-${end}/${info.size}` }) },
  });
}

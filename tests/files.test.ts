import { mkdtemp, readFile, rename, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let dir: string;
let files: typeof import("@/modules/storage/files");
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "curso-"));
  Object.assign(process.env, { STORAGE_DIR: dir, DATABASE_URL: "postgresql://u:p@localhost/x", APP_URL: "http://localhost", AUTH_SECRET: "x".repeat(32) });
  files = await import("@/modules/storage/files");
});
afterAll(() => rm(dir, { recursive: true, force: true }));
const body = (text: string) => new Response(text).body as unknown as Parameters<typeof files.append>[1];

describe("archivos", () => {
  it("reconoce el tipo por contenido y no por nombre", () => {
    const script = Buffer.from("<script>alert(1)</script>");
    expect(() => files.checkType("IMAGE", "foto.png", script)).toThrow(/imagen/);
    expect(() => files.checkType("VIDEO", "clase.mp4", script)).toThrow(/MP4/);
    expect(() => files.checkType("FILE", "guia.pdf", script)).toThrow(/no corresponde/);
    expect(() => files.checkType("FILE", "pagina.html", script)).toThrow(/no admitido/);
    expect(() => files.checkType("FILE", "constructor", script)).toThrow(/no admitido/);
    expect(files.checkType("FILE", "notas.txt", script)).toBe("application/octet-stream");
    expect(files.checkType("FILE", "guia.PDF", Buffer.from("%PDF-1.7"))).toBe("application/pdf");
    expect(files.checkType("VIDEO", "x", Buffer.from("\0\0\0\x20ftypisom", "latin1"))).toBe("video/mp4");
  });
  it("une las partes, y rechaza más datos de los anunciados", async () => {
    expect(await files.append("subida-uno", body("01234"), 0, 10)).toBe(5);
    expect(await files.partialSize("subida-uno")).toBe(5);
    expect(await files.append("subida-uno", body("56789"), 5, 10)).toBe(10);
    expect(await files.finish("subida-uno")).toBe(10);
    expect(await readFile(path.join(dir, "subida-uno"), "utf8")).toBe("0123456789");
    await expect(files.append("subida-dos", body("x".repeat(100)), 0, 50)).rejects.toThrow(/cambió/);
  });
  it("borra solo las subidas abandonadas y cuenta las propias", async () => {
    await files.append("persona1-vieja", body("x"), 0, 9);
    await files.append("persona1-nueva", body("xx"), 0, 9);
    await files.append("persona2-nueva", body("xxxx"), 0, 9);
    await utimes(path.join(dir, "persona1-vieja.part"), 1, 1);
    expect(await files.pendingBytes("persona1", "otra")).toBe(2);
    expect(await files.pendingBytes("persona1", "persona1-nueva")).toBe(0);
    expect(await files.partialSize("persona1-vieja")).toBe(0);
  });
  it("rechaza identificadores que salen de la carpeta", async () => {
    await expect(files.append("../../etc/passwd", body("x"), 0, 50)).rejects.toThrow(/no válido/);
  });
  it("entrega rangos", async () => {
    await files.append("archivo-bueno", body("0123456789"), 0, 10);
    await files.finish("archivo-bueno");
    const get = (range?: string) => files.serve("archivo-bueno", new Request("http://x", { headers: range ? { range } : {} }), {});
    expect((await get()).status).toBe(200);
    const part = await get("bytes=2-4");
    expect([part.status, part.headers.get("content-range"), await part.text()]).toEqual([206, "bytes 2-4/10", "234"]);
    expect(await (await get("bytes=-3")).text()).toBe("789");
    expect(await (await get("bytes=8-99")).text()).toBe("89");
    expect((await get("bytes=10-")).status).toBe(416);
    expect((await files.serve("no-existe-aqui", new Request("http://x"), {})).status).toBe(404);
  });
  it("cortar un video a medias no deja errores ni archivos abiertos", async () => {
    await writeFile(path.join(dir, "video-largo"), Buffer.alloc(4 * 1024 ** 2));
    const errors: unknown[] = [], note = (e: unknown) => errors.push(e);
    process.on("uncaughtException", note);
    try {
      await Promise.all(Array.from({ length: 200 }, async (_, i) => {
        const stop = new AbortController();
        const reader = (await files.serve("video-largo", new Request("http://x", { signal: stop.signal }), {})).body!.getReader();
        for (let n = 0; n <= i % 4; n++) await reader.read();
        // Con la lectura en pausa, pedir más y cortar enseguida: así se corta un video al adelantarlo.
        await new Promise((next) => setTimeout(next, 20));
        const pending = reader.read().catch(() => {});
        if (i % 2) stop.abort();
        await reader.cancel().catch(() => {});
        await pending;
        stop.abort();
      }));
      await new Promise((next) => setTimeout(next, 200));
    } finally {
      process.off("uncaughtException", note);
    }
    expect(errors).toEqual([]);
    // En Windows, un archivo que sigue abierto no se puede reemplazar.
    await rename(path.join(dir, "video-largo"), path.join(dir, "video-cerrado"));
  });
});

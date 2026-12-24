import { FileError } from "./files";

/** Convierte SRT o VTT al formato que entiende el navegador. */
export function toVtt(data: Buffer): Buffer {
  let text: string;
  // Muchos programas en español guardan los subtítulos en Windows-1252.
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(data); } catch { text = new TextDecoder("windows-1252").decode(data); }
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!text.startsWith("WEBVTT")) text = `WEBVTT\n\n${text.replace(/(\d{1,2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2")}`;
  if (!/(\d{2}:)?\d{2}:\d{2}\.\d{3}\s+-->\s+(\d{2}:)?\d{2}:\d{2}\.\d{3}/.test(text)) throw new FileError("El archivo no tiene subtítulos válidos. Usa SRT o VTT.");
  return Buffer.from(`${text}\n`);
}

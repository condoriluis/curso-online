import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "@/env";

/** Clave aparte de la de sesión, derivada del mismo secreto. */
const key = () => Buffer.from(hkdfSync("sha256", env().AUTH_SECRET, "", "datos-bancarios", 32));

export function seal(value: unknown) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  return Buffer.concat([iv, c.update(JSON.stringify(value), "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
/** Devuelve null si el dato fue alterado o si cambió el secreto del servidor. */
export function unseal<T>(sealed: string): T | null {
  try {
    const raw = Buffer.from(sealed, "base64"), d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(-16));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(12, -16)), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

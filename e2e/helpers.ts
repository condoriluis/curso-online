import { createHmac } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { test as base, expect, type Page } from "@playwright/test";

export { expect };
export const PASSWORD = "curso-demo-2026";

let n = 0;
/** Cada prueba usa otra IP, para que el límite de intentos de una no afecte a las demás. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide, info) => provide({ "x-forwarded-for": `10.${info.workerIndex}.${process.pid % 250}.${++n}` }),
});

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

/** Primer ingreso de un administrador: activa los dos pasos y devuelve la clave. */
export async function signInAdmin(page: Page, email: string) {
  await signIn(page, email);
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL(/seguridad\?motivo=admin/);
  await page.getByLabel("Confirma tu contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Configurar" }).click();
  const secret = (await page.getByTestId("clave-2fa").textContent())!;
  await page.getByLabel("Código de 6 dígitos").fill(totp(secret));
  await page.getByRole("button", { name: "Activar" }).click();
  await page.getByRole("link", { name: "Ir a administrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  return secret;
}

export async function mailLink(to: string, subject: RegExp) {
  let link = "";
  await expect(async () => {
    for (const file of (await readdir("test-results/mail").catch(() => [])).sort().reverse()) {
      const mail = JSON.parse(await readFile(`test-results/mail/${file}`, "utf8"));
      if (mail.to === to && subject.test(mail.subject)) { link = mail.url; return; }
    }
    throw new Error(`No llegó el correo a ${to}`);
  }).toPass({ timeout: 8000 });
  return link;
}

export function totp(secret: string, at = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=+$/, "")].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  return String((hash.readUInt32BE(hash.at(-1)! & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

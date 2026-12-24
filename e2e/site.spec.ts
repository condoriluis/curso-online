import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });
const watchErrors = (page: Page) => { const errors: string[] = []; page.on("console", (m) => m.type() === "error" && errors.push(`${m.text()} ${m.location().url}`)); page.on("pageerror", (e) => errors.push(e.message)); return errors; };
const fits = async (page: Page, path: string) => { await page.goto(path); await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0); };

test("reportar, ocultar una reseña y editar marca, inicio y páginas", async ({ page, browser }) => {
  test.setTimeout(75_000);
  const errors = watchErrors(page);
  page.on("dialog", (d) => d.accept());
  const reader = await browser.newPage(session("10.97.1.1"));
  await enter(reader, "mateo@example.com");
  await reader.goto("/cursos/cobra-bien-tu-trabajo-independiente");
  await reader.getByRole("button", { name: "Reportar" }).click();
  await reader.getByLabel("¿Qué ocurre?").fill("No habla del curso.");
  await reader.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(reader.getByText("Gracias. Lo revisaremos.")).toBeVisible();

  await signInAdmin(page, "contenido@example.com");
  await page.getByRole("link", { name: /Reportes de contenido/ }).click();
  await expect(page.getByText("No habla del curso.")).toBeVisible();
  await page.getByRole("button", { name: "Ocultar" }).click();
  await expect(page.getByText("No hay reportes por revisar")).toBeVisible();
  await reader.reload();
  await expect(reader.getByText("Subí mis precios con argumentos.")).toHaveCount(0);
  await page.goto("/admin/moderacion?ver=resenas&q=argumentos");
  await page.getByRole("button", { name: "Mostrar" }).click();
  await expect(page.getByRole("button", { name: "Ocultar" })).toBeVisible();

  await page.goto("/admin/contenido");
  await page.getByRole("button", { name: "Quitar pregunta 2" }).click();
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await page.getByRole("textbox", { name: "Pregunta 5" }).fill("¿Dan becas?");
  await page.getByRole("textbox", { name: "Respuesta 5" }).fill("Sí, dos veces por año.");
  await page.getByRole("button", { name: "Subir pregunta 5" }).click();
  await page.getByRole("button", { name: "Guardar inicio" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();
  await page.getByLabel("Logo", { exact: true }).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: await sharp({ create: { width: 90, height: 90, channels: 3, background: "#7a3524" } }).png().toBuffer() });
  await page.getByRole("button", { name: "Subir logo" }).click();
  await expect(page.getByAltText("Logo actual")).toBeVisible();
  const logo = (await page.getByAltText("Logo actual").getAttribute("src"))!;
  expect((await reader.request.get(logo)).headers()["content-type"]).toBe("image/png");
  expect((await reader.request.post("/api/marca", { headers: { origin: "http://localhost:3100" }, data: Buffer.from("x") })).status()).toBe(403);
  await page.getByRole("button", { name: "Quitar logo" }).click();
  await expect(page.getByAltText("Logo actual")).toHaveCount(0);

  await reader.goto("/");
  await expect(reader.getByText("¿Dan becas?")).toBeVisible();
  await expect(reader.getByText("¿Puedo ver algo antes de decidir?")).toHaveCount(0);

  await page.goto("/admin/contenido/paginas/nueva");
  await page.getByLabel("Título").fill("Becas");
  await page.getByLabel("Dirección").fill("cursos");
  await page.getByLabel("Contenido").fill("Texto **importante**.\n\n## Requisitos\n\n- Uno\n- [Ver cursos](/cursos)\n- [malo](javascript:alert(1))");
  await page.getByRole("button", { name: "Guardar página" }).click();
  await expect(page.getByText("Esa dirección ya la usa el sitio.").first()).toBeVisible();
  await page.getByLabel("Dirección").fill("becas");
  await page.getByRole("button", { name: "Guardar página" }).click();
  await expect(page).toHaveURL(/paginas\/becas$/);
  expect((await reader.goto("/becas"))!.status()).toBe(404);
  await page.getByLabel("Publicada").check();
  await page.getByRole("button", { name: "Guardar página" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();
  await reader.goto("/becas");
  await expect(reader.getByRole("heading", { name: "Requisitos" })).toBeVisible();
  await expect(reader.locator('a[href^="javascript"]')).toHaveCount(0);
  await expect(reader.getByRole("contentinfo").getByRole("link", { name: "Becas" })).toBeVisible();
  await reader.goto("/contacto");
  await expect(reader.getByRole("link", { name: /Escribir al \+591/ })).toBeVisible();
  await reader.setViewportSize({ width: 360, height: 740 });
  for (const p of ["/terminos", "/contacto", "/"]) await fits(reader, p);
  await reader.close();
  expect(errors).toEqual([]);
});

import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect, mailLink, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });
const watchErrors = (page: Page) => { const errors: string[] = []; page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("pageerror", (e) => errors.push(e.message)); return errors; };
const fits = async (page: Page, path: string) => { await page.goto(path); await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0); };

test("un instructor pide un retiro, administración lo paga y el saldo cuadra", async ({ page, browser }) => {
  test.setTimeout(75_000);
  const errors = watchErrors(page);
  page.on("dialog", (d) => d.accept());
  const admin = await browser.newPage(session("10.97.0.1"));
  admin.on("dialog", (d) => d.accept());
  await enter(page, "ines@example.com");
  await page.goto("/instructor/ganancias");
  await expect(page.getByText("Guarda tu cuenta bancaria")).toBeVisible();
  await page.getByLabel("Banco").fill("Banco de prueba");
  await page.getByLabel("Número de cuenta").fill("4010-55");
  await page.getByLabel("Titular", { exact: true }).fill("Inés Valverde");
  await page.getByLabel("CI o NIT del titular").fill("7788990");
  await page.getByRole("button", { name: "Guardar cuenta" }).click();
  await expect(page.getByText("Cuenta guardada.")).toBeVisible();
  const amount = page.getByLabel("Monto en bolivianos");
  await expect(amount).toBeVisible();
  await amount.fill("99999");
  await page.getByRole("button", { name: "Pedir retiro" }).click();
  await expect(page.getByText(/^Tienes Bs .* disponibles\.$/)).toBeVisible();
  await amount.fill("360,50");
  await page.getByRole("button", { name: "Pedir retiro" }).click();
  await expect(page.getByText("Tienes un retiro en proceso")).toBeVisible();

  await signInAdmin(admin, "finanzas@example.com");
  await admin.getByRole("link", { name: /Retiros por pagar/ }).click();
  await expect(admin.getByText("4010-55")).toBeVisible();
  await expect(admin.getByText("Confirma con la persona antes de pagar")).toBeVisible();
  await admin.getByRole("button", { name: "Marcar como pagado" }).click();
  await expect(admin.getByText("Escribe la referencia de la transferencia.")).toBeVisible();
  await admin.getByLabel(/Referencia de la transferencia/).fill("TR-360");
  await admin.getByRole("button", { name: "Marcar como pagado" }).click();
  await expect(admin.getByText("No hay retiros por pagar")).toBeVisible();
  expect(await mailLink("ines@example.com", /Te transferimos Bs 360,50/)).toMatch(/\/instructor\/ganancias$/);
  await page.reload();
  await expect(page.getByText("Referencia TR-360")).toBeVisible();
  await expect(page.getByText("−Bs 360,50")).toBeVisible();
  const mine = await page.request.get("/api/ganancias");
  expect(await mine.text()).toContain("Retiro;Referencia TR-360;-360,5;");

  // Comisión propia y ajuste.
  await admin.getByRole("link", { name: "Inés Valverde" }).first().click();
  await admin.getByLabel("Comisión propia (%)").fill("25");
  await admin.getByRole("button", { name: "Guardar comisión" }).click();
  await expect(admin.getByText("Guardada.")).toBeVisible();
  await admin.getByLabel("Monto en bolivianos").fill("10");
  await admin.getByLabel("Motivo").fill("Bono por reseñas");
  await admin.getByRole("button", { name: "Guardar ajuste" }).click();
  await expect(admin.getByText("Bono por reseñas")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Recibes el 75 %")).toBeVisible();

  // Reportes: solo para administración.
  await admin.goto("/admin/reportes");
  await expect(admin.getByRole("heading", { name: "Por instructor" })).toBeVisible();
  const detail = await admin.request.get("/api/reportes?vista=detalle");
  expect(detail.headers()["content-type"]).toContain("text/csv");
  expect(await detail.text()).toContain("rosa@example.com");
  expect((await page.request.get("/api/reportes?vista=detalle")).status()).toBe(403);
  await page.goto("/admin/reportes");
  await expect(page).not.toHaveURL(/reportes/);
  await admin.setViewportSize({ width: 360, height: 740 });
  for (const p of ["/admin/reportes", "/admin/retiros", "/admin/moderacion?ver=resenas", "/admin/contenido"]) await fits(admin, p);
  await page.setViewportSize({ width: 360, height: 740 });
  await fits(page, "/instructor/ganancias");
  await admin.close();
  expect(errors).toEqual([]);
});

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

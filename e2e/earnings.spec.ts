import type { Page } from "@playwright/test";
import { expect, mailLink, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });
const watchErrors = (page: Page) => { const errors: string[] = []; page.on("console", (m) => m.type() === "error" && errors.push(`${m.text()} ${m.location().url}`)); page.on("pageerror", (e) => errors.push(e.message)); return errors; };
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
  await expect(admin.getByText("4010-55")).toHaveCount(0);
  await admin.getByRole("button", { name: "Empezar pago" }).click();
  await expect(admin.getByText("4010-55")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Lo estamos transfiriendo")).toBeVisible();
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

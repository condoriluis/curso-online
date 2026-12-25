import { createHmac } from "node:crypto";
import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect, mailLink, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });
const image = async (color: string) => ({ name: "pago.png", mimeType: "image/png", buffer: await sharp({ create: { width: 400, height: 700, channels: 3, background: color } }).png().toBuffer() });
const checkout = async (page: Page, button: string) => { await page.getByLabel("Acepto la política de reembolso").check(); await page.getByRole("button", { name: button }).click(); await expect(page).toHaveURL(/\/pedidos\/P-/); };

test("comprar por transferencia, corregir el comprobante, estudiar y pedir reembolso", async ({ page, browser }) => {
  test.setTimeout(90_000);
  page.on("dialog", (d) => d.accept());
  const admin = await browser.newPage(session("10.98.0.1")), stranger = await browser.newPage(session("10.98.0.2"));
  admin.on("dialog", (d) => d.accept());
  await signInAdmin(admin, "ventas@example.com");
  await admin.goto("/admin/ajustes");
  await admin.getByLabel("Imagen del QR").setInputFiles(await image("#0f5a43"));
  await admin.getByRole("button", { name: "Subir QR" }).click();
  await expect(admin.getByAltText("QR de cobro actual")).toBeVisible();

  await enter(page, "compras@example.com");
  await page.goto("/cursos/sistemas-de-diseno-que-se-usan");
  await expect(page.getByText("Bs 360", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Comprar curso" }).click();
  await expect(page.getByRole("heading", { name: "Carrito" })).toBeVisible();
  await page.getByRole("link", { name: "Continuar", exact: true }).click();
  await page.getByLabel("Cupón (opcional)").fill("nada");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText("Ese cupón no existe")).toBeVisible();
  await page.getByLabel("Cupón (opcional)").fill("bienvenida");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText("Bs 288")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar al pago" })).toBeDisabled();
  await page.getByLabel("NIT o CI").fill("1234567");
  await checkout(page, "Continuar al pago");
  const url = page.url(), number = url.split("/").pop()!;
  expect(await mailLink("compras@example.com", /falta tu pago/)).toBe(url);
  await expect(page.getByAltText(/QR para pagar/)).toBeVisible();

  // Un archivo que no es imagen ni PDF se rechaza; una captura, se acepta.
  const input = page.getByLabel(/Foto, captura o PDF/);
  await page.getByLabel("Número de operación").fill("OP-77");
  await input.setInputFiles({ name: "pago.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>") });
  await page.getByRole("button", { name: "Enviar comprobante" }).click();
  await expect(page.getByText("Usa una foto o captura")).toBeVisible();
  await input.setInputFiles(await image("#888888"));
  await page.getByLabel("Número de operación").fill("OP-77");
  await page.getByRole("button", { name: "Enviar comprobante" }).click();
  await expect(page.getByText("Recibimos tu comprobante")).toBeVisible();
  const receipt = (await page.locator('a[href^="/api/comprobantes/"]').last().getAttribute("href"))!;

  // Otra persona no ve el pedido ni el comprobante.
  await enter(stranger, "diego@example.com");
  expect((await stranger.goto(url))!.status()).toBe(404);
  expect((await stranger.request.get(receipt)).status()).toBe(404);
  expect((await stranger.request.post(`/api/comprobantes?pedido=${number}`, { headers: { origin: "http://localhost:3100" }, data: Buffer.from("x") })).status()).toBe(404);
  expect((await stranger.request.post("/api/comprobantes", { headers: { origin: "http://localhost:3100" }, data: Buffer.from("x") })).status()).toBe(403);
  await stranger.close();

  await admin.goto("/admin/pedidos");
  await admin.getByRole("link", { name: number }).click();
  await expect(admin.getByText("Operación OP77.")).toBeVisible();
  await admin.getByLabel("Comentario").fill("No se lee el monto.");
  await admin.getByRole("button", { name: "Rechazar" }).click();
  await expect(admin.getByText("Falta el pago")).toBeVisible();
  await page.goto(await mailLink("compras@example.com", /No pudimos confirmar/));
  await expect(page.getByText("No pudimos confirmar tu pago: No se lee el monto.")).toBeVisible();
  await page.getByLabel("Número de operación").fill("OP-78");
  await input.setInputFiles({ name: "pago.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await page.getByRole("button", { name: "Enviar comprobante" }).click();
  await expect(page.getByText("Recibimos tu comprobante")).toBeVisible();
  await admin.reload();
  await admin.getByRole("button", { name: "Aprobar pago" }).click();
  await expect(admin.getByText("Pagado", { exact: true })).toBeVisible();

  await page.reload();
  await page.getByRole("link", { name: "Empezar a estudiar" }).click();
  await page.getByRole("link", { name: "Empezar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Completar y seguir" })).toBeVisible();
  const lesson = page.url();

  await page.goto(url);
  await page.getByRole("button", { name: "Pedir reembolso" }).click();
  await page.getByLabel("¿Por qué lo pides?").fill("Me equivoqué de curso.");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByText("Reembolso solicitado")).toBeVisible();
  await admin.goto("/admin/pedidos?ver=reembolsos");
  await admin.getByRole("link", { name: number }).click();
  await admin.getByLabel(/Referencia de la devolución/).fill("DEV-1");
  await admin.getByRole("button", { name: "Confirmar devolución" }).click();
  await expect(admin.getByText("Reembolsado").first()).toBeVisible();
  await page.goto(lesson);
  await expect(page).toHaveURL(/\/cursos\/sistemas-de-diseno-que-se-usan$/);
  await admin.goto("/admin/auditoria");
  await expect(admin.getByText(`Reembolsó en: ${number}`)).toBeVisible();
  await admin.close();
});

test("suscribirse con un aviso firmado de la pasarela, estudiar y cancelar", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await enter(page, "suscrita@example.com");
  await page.goto("/planes");
  await page.getByRole("link", { name: "Suscribirme: Mensual" }).click();
  await checkout(page, "Continuar al pago");
  const number = page.url().split("/").pop()!;
  const send = (extra: object, secret = "firma-solo-para-pruebas-0123456789", at = Math.floor(Date.now() / 1000)) => {
    const body = JSON.stringify({ eventId: `evento-${number}`, number, amount: 9900, currency: "BOB", reference: `ref-${number}`, ...extra });
    return page.request.post("/api/pagos/webhook", { data: Buffer.from(body), headers: { "content-type": "application/json", "x-fecha": String(at), "x-firma": createHmac("sha256", secret).update(`${at}.${body}`).digest("hex") } });
  };
  expect((await send({}, "otra-clave")).status()).toBe(401);
  expect((await send({}, undefined, Math.floor(Date.now() / 1000) - 600)).status()).toBe(401);
  expect(await (await send({ eventId: "corto", amount: 1 })).json()).toEqual({ result: "mismatch" });
  await page.reload();
  await expect(page.getByText("Falta el pago")).toBeVisible();
  expect(await (await send({})).json()).toEqual({ result: "paid" });
  expect(await (await send({})).json()).toEqual({ result: "duplicate" });

  await page.goto("/cursos/apis-seguras-con-node-js");
  await page.getByRole("button", { name: "Empezar con mi suscripción" }).click();
  await expect(page).toHaveURL(/\/aprender\/apis-seguras/);
  await page.goto("/cuenta/suscripcion");
  await page.getByRole("button", { name: "Cancelar suscripción" }).click();
  await expect(page.getByText("Conservas el acceso hasta el")).toBeVisible();
  await page.goto("/aprender");
  await expect(page.getByRole("link", { name: "Empezar", exact: true }).or(page.getByRole("link", { name: "Continuar", exact: true }))).toBeVisible();
});

test("planes y cupones desde administración, y pantallas de venta en un teléfono", async ({ page, browser }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 740 });
  await signInAdmin(page, "planes@example.com");
  await page.goto("/admin/cupones");
  await page.getByLabel("Código").fill("prueba-50");
  await page.getByLabel("Descuento", { exact: true }).selectOption("AMOUNT");
  await page.getByLabel("Monto", { exact: true }).fill("50,50");
  await page.getByRole("button", { name: "Crear cupón" }).click();
  await expect(page.getByRole("heading", { name: /PRUEBA-50/ })).toBeVisible();
  await expect(page.getByText("Bs 50,50 de descuento en todos los cursos")).toBeVisible();
  await page.goto("/admin/suscripciones");
  await page.getByText("Agregar un plan").click();
  await page.locator("details[open]").getByLabel("Nombre").fill("Trimestral");
  await page.locator("details[open]").getByLabel("Meses que cubre").fill("3");
  await page.locator("details[open]").getByLabel("Precio en bolivianos").fill("250");
  await page.getByRole("button", { name: "Crear plan" }).click();
  await expect(page.getByText("Bs 250 cada 3 meses")).toBeVisible();

  const guest = await browser.newPage({ ...session("10.98.2.1"), viewport: { width: 360, height: 740 } });
  await enter(guest, "telefono@example.com");
  await guest.goto("/cursos/sql-para-responder-preguntas");
  await guest.getByRole("button", { name: "Comprar curso" }).click();
  await expect(guest.getByRole("heading", { name: "Carrito" })).toBeVisible();
  await guest.goto("/pagar?plan=no-existe");
  await expect(guest.getByText("Ese plan ya no está disponible.")).toBeVisible();
  await guest.goto("/pagar");
  await checkout(guest, "Continuar al pago");
  const order = new URL(guest.url()).pathname;
  await guest.goto("/cursos/analisis-de-datos-con-python");
  await guest.getByRole("button", { name: "Comprar curso" }).click();
  await expect(guest.getByRole("heading", { name: "Carrito" })).toBeVisible();
  for (const [p, paths] of [[page, ["/admin", "/admin/pedidos?ver=todos", "/admin/pedidos/P-EJEMPLO1", "/admin/suscripciones", "/admin/cupones", "/admin/ajustes"]], [guest, ["/planes", "/carrito", "/pagar", "/pedidos", order, "/cuenta/suscripcion"]]] as const)
    for (const path of paths) {
      await p.goto(path);
      await expect(p.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  await guest.close();
  expect(errors).toEqual([]);
});

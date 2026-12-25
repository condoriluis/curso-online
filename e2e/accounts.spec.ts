import { Client } from "pg";
import { expect, mailLink, PASSWORD, signIn, signInAdmin, test, totp } from "./helpers";

test("registro, confirmación, cierre y recuperación de contraseña", async ({ page }) => {
  const email = "nueva@example.com";
  await page.goto("/registro");
  await page.getByLabel("Nombre").fill("Persona Nueva");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill("una frase bien larga");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();

  await signIn(page, email, "una frase bien larga");
  await expect(page.getByText("Falta confirmar tu correo")).toBeVisible();
  await page.goto(await mailLink(email, /Confirma/));
  await expect(page.getByRole("heading", { name: "Mi cuenta" })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("link", { name: "Ingresar" }).first()).toBeVisible();

  await page.goto("/recuperar");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
  await page.goto(await mailLink(email, /contraseña nueva/));
  await page.getByLabel("Contraseña nueva").fill("otra frase bien larga");
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page.getByText("Contraseña guardada")).toBeVisible();
  await signIn(page, email, "una frase bien larga");
  await expect(page.getByText("no coinciden")).toBeVisible();
  await signIn(page, email, "otra frase bien larga");
  await expect(page).toHaveURL(/\/cuenta$/);
});

test("registrar un correo existente no lo revela", async ({ page }) => {
  await page.goto("/registro");
  await page.getByLabel("Nombre").fill("Otra");
  await page.getByLabel("Correo").fill("diego@example.com");
  await page.getByLabel("Contraseña").fill("una frase bien larga");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
});

test("nadie se asigna un rol al registrarse o editar su perfil", async ({ page, request }) => {
  const origin = { origin: "http://localhost:3100" };
  await request.post("/api/auth/sign-up/email", { headers: origin, data: { name: "X", email: "trampa@example.com", password: "una frase bien larga", role: "ADMIN" } });
  await signIn(page, "diego@example.com");
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.request.post("/api/auth/update-user", { headers: origin, data: { role: "ADMIN", twoFactorEnabled: true } });
  await page.goto("/admin");
  await expect(page).toHaveURL(/sin-permiso/);
});

test("los paneles rechazan a visitantes y estudiantes", async ({ page }) => {
  for (const path of ["/admin", "/admin/usuarios", "/admin/auditoria", "/instructor", "/cuenta"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/ingresar\?next=/);
  }
  await signIn(page, "lucia@example.com");
  await expect(page).toHaveURL(/\/cuenta$/);
  for (const path of ["/admin", "/admin/usuarios", "/admin/instructores", "/admin/cursos", "/admin/categorias", "/admin/auditoria"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/sin-permiso/);
  }
  await page.goto("/instructor");
  await expect(page).toHaveURL(/ensenar/);
});

test("tras ingresar no se puede salir a otro sitio", async ({ page }) => {
  await page.goto("/ingresar?next=//example.org");
  await page.getByLabel("Correo").fill("ines@example.com");
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL("http://localhost:3100/cuenta");
  await page.goto("/instructor");
  await expect(page.getByRole("heading", { name: "Mis cursos" })).toBeVisible();
});

test("demasiados intentos se bloquean", async ({ page }) => {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill("marina@example.com");
  await expect(async () => {
    await page.getByLabel("Contraseña").fill("equivocada-1");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page.getByText("Demasiados intentos")).toBeVisible({ timeout: 700 });
  }).toPass({ timeout: 15000, intervals: [50] });
});

test("la sesión de administración vence a las 12 horas", async ({ page }) => {
  await signInAdmin(page, "vencida@example.com");
  await page.goto("/admin/pedidos");
  await expect(page.getByRole("heading", { level: 1, name: "Pedidos" })).toBeVisible();
  const db = new Client({ connectionString: process.env.E2E_DATABASE_URL });
  await db.connect();
  const { rowCount } = await db.query(`UPDATE "Session" SET "createdAt" = "createdAt" - interval '13 hours' WHERE "userId" = (SELECT "id" FROM "User" WHERE "email" = 'vencida@example.com')`);
  await db.end();
  expect(rowCount).toBeGreaterThan(0);
  await page.goto("/admin/pedidos");
  await expect(page).toHaveURL(/ingresar/);
  expect((await page.request.get("/api/reportes?vista=periodo")).status()).toBeGreaterThanOrEqual(400);
});

test("administrador: dos pasos obligatorio, solicitudes, usuarios, categorías y auditoría", async ({ page, browser }) => {
  test.setTimeout(60_000);
  page.on("dialog", (d) => d.accept());
  const secret = await signInAdmin(page, "admin@example.com");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();

  // Solicitud: rechazar exige motivo; aprobar abre el panel de instructor.
  await page.getByRole("link", { name: /^Solicitudes/ }).click();
  await page.getByRole("button", { name: "Rechazar" }).click();
  await expect(page.getByText("Explica el motivo")).toBeVisible();
  await page.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByText("Aprobada")).toBeVisible();
  const other = await browser.newPage({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": "10.99.0.1" } });
  await signIn(other, "camila@example.com");
  await expect(other).toHaveURL(/\/cuenta$/);
  await other.goto("/instructor");
  await expect(other.getByText("Crea tu primer curso")).toBeVisible();

  // Suspender corta una sesión abierta y el ingreso siguiente.
  await page.goto("/admin/usuarios?q=camila");
  await page.getByRole("button", { name: "Suspender" }).click();
  await expect(page.getByText("Suspendida", { exact: true })).toBeVisible();
  await other.goto("/cuenta");
  await expect(other).toHaveURL(/ingresar/);
  await signIn(other, "camila@example.com");
  await expect(other.getByText("está suspendida")).toBeVisible();
  await other.close();

  await page.goto("/admin/categorias");
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Crear categoría" }) });
  await form.getByLabel("Nombre").fill("Fotografía");
  await form.getByRole("button", { name: "Crear categoría" }).click();
  await expect(page.getByText("Categoría creada")).toBeVisible();
  await page.goto("/categorias/fotografia");
  await expect(page.getByText("Todavía no hay cursos en este tema")).toBeVisible();

  await page.goto("/admin/auditoria");
  for (const text of ["Aprobó como instructor: Camila Rey", "Suspendió la cuenta: Camila Rey", "Creó la categoría: Fotografía"]) await expect(page.getByText(text)).toBeVisible();

  // El siguiente ingreso pide el código.
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByRole("link", { name: "Ingresar" }).first()).toBeVisible();
  await signIn(page, "admin@example.com");
  await expect(page.getByLabel("Código de 6 dígitos")).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/ingresar/);
  await signIn(page, "admin@example.com");
  await page.getByLabel("Código de 6 dígitos").fill(totp(secret));
  await page.getByRole("button", { name: "Verificar" }).click();
  await expect(page).toHaveURL(/\/cuenta$/);
});

test("abrir la cuenta en un dispositivo de más cierra el más antiguo", async ({ browser }) => {
  const max = 8; // MAX_DEVICES en playwright.config.ts
  const pages = [];
  for (let i = 0; i <= max; i++) {
    const page = await browser.newPage({ baseURL: "http://localhost:3100", locale: "es", extraHTTPHeaders: { "x-forwarded-for": `10.96.1.${i}` } });
    await signIn(page, "dispositivos@example.com");
    await expect(page).toHaveURL(/\/cuenta$/);
    pages.push(page);
  }
  expect((await pages[0]!.request.get("/api/mis-datos")).status()).toBe(401);
  expect((await pages[1]!.request.get("/api/mis-datos")).status()).toBe(200);
  expect((await pages[max]!.request.get("/api/mis-datos")).status()).toBe(200);
  await Promise.all(pages.map((p) => p.close()));
});

test("adivinar una contraseña cambiando de IP también se bloquea", async ({ request }) => {
  const attempt = (i: number, password: string) => request.post("/api/auth/sign-in/email", { headers: { origin: "http://localhost:3100", "x-forwarded-for": `10.95.2.${i}` }, data: { email: "sin-cuenta@example.com", password } });
  const codes = [];
  for (let i = 0; i < 21; i++) codes.push((await attempt(i, "equivocada-123")).status());
  expect(codes).toEqual([...Array(20).fill(401), 429]);
});

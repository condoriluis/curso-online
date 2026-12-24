import type { Page } from "@playwright/test";
import { expect, mailLink, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const saved = (page: Page) => expect(page.getByText(/^Guardado a las/).first()).toBeVisible();
const upload = (page: Page, label: string, file: Parameters<ReturnType<Page["getByLabel"]>["setInputFiles"]>[0]) => page.locator(`input[type=file][aria-label="${label}"]`).setInputFiles(file);
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("de curso vacío a publicado: archivos, revisión, corrección y permisos", async ({ page, browser }) => {
  test.setTimeout(90_000);
  page.on("dialog", (d) => d.accept());
  await enter(page, "marina@example.com");
  await page.goto("/instructor/cursos/nuevo");
  await page.getByLabel("Título").fill("Fotografía de producto");
  await page.getByLabel("Categoría").selectOption({ label: "Diseño: Producto digital" });
  await page.getByRole("button", { name: "Crear curso" }).click();
  await expect(page.getByRole("heading", { name: /Fotografía de producto/ })).toBeVisible();
  const editor = page.url(), id = editor.split("/").pop()!;

  // Los datos se guardan solos y sobreviven a recargar.
  await page.getByLabel("Subtítulo").fill("Luz, encuadre y edición con lo que tienes en casa");
  await page.getByLabel("Descripción", { exact: true }).fill("Un recorrido práctico para fotografiar productos pequeños.\n\nTerminas con una serie lista para tu tienda en línea.");
  await page.getByLabel("Qué podrá hacer al terminar").fill("Iluminar con una ventana\nEditar una serie coherente");
  await saved(page);
  await page.reload();
  await expect(page.getByLabel("Subtítulo")).toHaveValue(/Luz, encuadre/);
  await upload(page, "Subir portada", { name: "portada.png", mimeType: "image/png", buffer: Buffer.from("no es una imagen") });
  await expect(page.getByText("Usa una imagen JPG, PNG o WebP.")).toBeVisible();
  await upload(page, "Subir portada", { name: "portada.png", mimeType: "image/png", buffer: png });
  await expect(page.getByAltText("Portada actual")).toBeVisible();

  // Temario: clase de video, cuestionario y orden con el teclado.
  await page.getByRole("link", { name: "Temario", exact: true }).click();
  const addLesson = async (title: string, type: string) => {
    await page.goto(`${editor}/temario`);
    await page.getByRole("button", { name: /Agregar clase a/ }).click();
    await page.getByLabel("Título de la clase nueva").fill(title);
    await page.getByLabel("Tipo de clase").selectOption({ label: type });
    await page.getByRole("button", { name: "Crear clase" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  };
  await addLesson("La luz de una ventana", "Video");
  await upload(page, "Subir video", "e2e/fixtures/grabacion.webm");
  await expect(page.getByText(/grabacion\.webm, 7 s, .*KB/)).toBeVisible();
  const video = (await page.locator("video").getAttribute("src"))!;
  // Se corta la segunda parte: la subida se retoma sola y el archivo queda íntegro.
  const big = Buffer.alloc(9 * 1024 ** 2, "línea de datos ");
  let cut = false;
  await page.route(/archivos\?.*desde=8388608/, (r) => { if (cut) return r.continue(); cut = true; return r.abort(); });
  await upload(page, "Subir archivo", { name: "datos.csv", mimeType: "text/csv", buffer: big });
  await expect(page.getByRole("link", { name: "datos.csv" })).toBeVisible();
  expect(cut).toBe(true);
  const stored = await page.request.get((await page.getByRole("link", { name: "datos.csv" }).getAttribute("href"))!);
  expect(big.equals(await stored.body())).toBe(true);
  await upload(page, "Subir archivo", { name: "guía ñ.txt", mimeType: "text/plain", buffer: Buffer.from("Lista de materiales") });
  await expect(page.getByRole("link", { name: "guía ñ.txt" })).toBeVisible();
  await addLesson("Repaso", "Cuestionario");
  await page.getByRole("button", { name: "Agregar pregunta" }).click();
  await page.getByLabel("Enunciado").fill("¿Qué luz es más suave?");
  await page.getByLabel("Respuesta 1", { exact: true }).fill("La de una ventana");
  await page.getByLabel("Respuesta 2", { exact: true }).fill("Un foco directo");
  await page.getByRole("button", { name: "Guardar ahora" }).first().click();
  await expect(page.getByText("Pregunta 1: Marca al menos una respuesta correcta.")).toBeVisible();
  await page.getByLabel("La respuesta 1 es correcta").check();
  await page.getByRole("button", { name: "Guardar ahora" }).first().click();
  await saved(page);
  await page.goto(`${editor}/temario`);
  await page.getByRole("button", { name: "Subir Repaso" }).press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Repaso: posición 1 de 2" })).toBeAttached();
  await expect(async () => {
    await page.reload();
    await expect(page.locator("main li li a").first()).toHaveText("Repaso", { timeout: 500 });
  }).toPass({ timeout: 8000 });

  // El video es privado, con adelanto por rangos para quien edita.
  const range = await page.request.get(video, { headers: { range: "bytes=0-99" } });
  expect([range.status(), range.headers()["content-type"], (await range.body()).length]).toEqual([206, "video/webm", 100]);
  const visitor = await browser.newContext(session("10.98.0.1"));
  expect((await visitor.request.get(video)).status()).toBe(404);
  const rival = await browser.newPage(session("10.98.0.2"));
  await enter(rival, "tomas@example.com");
  expect((await rival.request.get(video)).status()).toBe(404);
  expect((await rival.goto(editor))!.status()).toBe(404);
  const attack = (origin?: string) => rival.request.post(`/api/cursos/${id}/archivos?tipo=cover&subida=subida-de-prueba-01&desde=0&total=${png.length}`, { data: png, headers: origin ? { origin } : {} });
  expect((await attack("http://localhost:3100")).status()).toBe(404);
  expect((await attack("https://otro.example")).status()).toBe(403);

  // Revisión: devolver con comentarios, corregir y aprobar.
  await page.goto(`${editor}/revision`);
  await page.getByRole("button", { name: "Enviar a revisión" }).click();
  await expect(page.getByText("Está en revisión y no se puede editar.")).toBeVisible();
  const admin = await browser.newPage(session("10.98.0.3"));
  await signInAdmin(admin, "revision@example.com");
  const openReview = async () => { await admin.goto("/admin/cursos?estado=revisar"); await admin.getByRole("link", { name: "Fotografía de producto" }).click(); };
  await openReview();
  await admin.getByRole("button", { name: "Devolver con comentarios" }).click();
  await expect(admin.getByText("Explica qué debe corregirse.")).toBeVisible();
  await admin.getByLabel("Comentarios para los instructores").fill("Agrega los materiales a la descripción.");
  await admin.getByRole("button", { name: "Devolver con comentarios" }).click();
  await expect(admin.getByText("Devuelta")).toBeVisible();
  await page.goto(await mailLink("marina@example.com", /correcciones/));
  await expect(page.getByText("Correcciones pedidas:")).toBeVisible();
  await page.getByRole("button", { name: "Enviar a revisión" }).click();
  await expect(page.getByText("Está en revisión y no se puede editar.")).toBeVisible();
  await openReview();
  await admin.getByRole("button", { name: "Aprobar y publicar" }).click();
  await expect(admin.getByText("Aprobada")).toBeVisible();

  // Publicado: portada pública, video todavía privado.
  const guest = await visitor.newPage();
  await guest.goto("/cursos?q=fotografia+de+producto");
  const cover = guest.locator('img[src^="/api/archivos/"]').first();
  await expect(cover).toHaveJSProperty("complete", true);
  expect(await cover.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  expect((await visitor.request.get(video)).status()).toBe(404);

  // Como muestra, el visitante sí lo reproduce.
  await page.goto(`${editor}/temario`);
  await page.getByRole("link", { name: "La luz de una ventana" }).click();
  await page.getByLabel(/Clase de muestra/).check();
  await page.getByRole("button", { name: "Guardar y publicar" }).click();
  await saved(page);
  await guest.goto("/cursos/fotografia-de-producto");
  await guest.getByRole("link", { name: "La luz de una ventana" }).click();
  await expect.poll(() => guest.locator("video").evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  await expect(guest.getByRole("link", { name: "Editar clase" })).toHaveCount(0);
  await Promise.all([visitor.close(), rival.close(), admin.close()]);
});

test("un precio nuevo espera revisión y una coinstructora entra al aceptar", async ({ page, browser }) => {
  page.on("dialog", (d) => d.accept());
  await enter(page, "ines@example.com");
  await page.goto("/instructor");
  await page.locator("h2 a").first().click();
  await page.getByRole("link", { name: "Precio" }).click();
  const publicUrl = await page.getByRole("link", { name: "Ver en el sitio" }).getAttribute("href");
  await page.getByLabel(/Precio en/).fill("99,90");
  await page.getByRole("button", { name: "Guardar y publicar" }).click();
  await expect(page.getByText("El precio nuevo espera revisión")).toBeVisible();
  const guest = await browser.newPage(session("10.98.1.1"));
  await guest.goto(publicUrl!);
  await expect(guest.getByText(/99[,.]90/)).toHaveCount(0);
  await page.getByRole("link", { name: "Revisión" }).click();
  await expect(page.getByText(/99[,.]90/)).toBeVisible();
  await page.getByRole("button", { name: "Descartar los cambios" }).click();
  await expect(page.getByText(/99[,.]90/)).toHaveCount(0);

  await page.getByRole("link", { name: "Instructores", exact: true }).last().click();
  await page.getByLabel("Correo del instructor").fill("nadie@example.com");
  await page.getByLabel("Porcentaje del reparto").fill("20");
  await page.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.getByText("No hay un instructor activo con ese correo.")).toBeVisible();
  await page.getByLabel("Correo del instructor").fill("tomas@example.com");
  await page.getByRole("button", { name: "Enviar invitación" }).click();
  await expect(page.getByText("Invitación pendiente")).toBeVisible();
  await enter(guest, "tomas@example.com");
  await guest.goto(await mailLink("tomas@example.com", /invitaron/));
  await guest.getByRole("button", { name: "Aceptar" }).click();
  await expect(guest.getByRole("heading", { name: "Invitaciones" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("80 %")).toBeVisible();
  await guest.close();
});

test("el editor cabe en un teléfono y no muestra errores", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 740 });
  await enter(page, "marina@example.com");
  await page.goto("/instructor");
  const course = (await page.locator("h2 a").last().getAttribute("href"))!;
  await page.goto(`${course}/temario`);
  const lesson = (await page.locator("main li li a").first().getAttribute("href"))!;
  for (const path of ["/instructor", "/instructor/cursos/nuevo", "/instructor/perfil", course, `${course}/temario`, lesson, `${course}/precio`, `${course}/instructores`, `${course}/revision`]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

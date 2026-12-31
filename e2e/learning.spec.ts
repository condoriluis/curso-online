import type { Page } from "@playwright/test";
import { expect, mailLink, signIn, signInAdmin, test } from "./helpers";

const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL(/\/cuenta$/); };
const session = (ip: string) => ({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-forwarded-for": ip } });

test("de la inscripción gratuita al certificado verificable", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await page.goto("/cursos/publica-tu-primera-web-desde-cero");
  await page.getByRole("link", { name: "Ingresar para inscribirme" }).click();
  await page.getByLabel("Correo").fill("elena@example.com");
  await page.getByLabel("Contraseña").fill("curso-demo-2026");
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.getByRole("button", { name: "Inscribirme gratis" }).click();
  await expect(page).toHaveURL(/\/aprender\/publica-/);

  // Diez lecturas; a mitad de camino, "continuar" abre la que sigue.
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByRole("button", { name: "Completar y seguir" })).toBeVisible();
    const from = page.url();
    await page.getByRole("button", { name: "Completar y seguir" }).click();
    await expect(page).not.toHaveURL(from);
    if (i === 5) {
      const here = page.url();
      await expect(page.getByRole("progressbar", { name: "Avance del curso" })).toHaveAttribute("aria-valuenow", "45");
      await page.goto("/aprender");
      await page.getByRole("link", { name: "Continuar", exact: true }).click();
      await expect(page).toHaveURL(here);
    }
  }

  // Cuestionario: falla sin revelar la solución, y luego aprueba.
  const answer = (name: string) => page.getByLabel(name, { exact: true }).check();
  await expect(page.getByRole("heading", { level: 1, name: "Comprueba lo que aprendiste" })).toBeVisible();
  expect(await page.content()).not.toContain("isCorrect");
  await expect(page.getByRole("button", { name: "Enviar respuestas" })).toBeDisabled();
  await answer("title"); await answer("Usar solo imágenes"); await answer("Para cambiar su tamaño");
  await page.getByRole("button", { name: "Enviar respuestas" }).click();
  await expect(page.getByText("Todavía no alcanza")).toContainText("Te quedan 2 intentos");
  await expect(page.getByText("Hay un solo h1 por página")).toHaveCount(0);
  await page.getByRole("button", { name: "Intentar de nuevo" }).click();
  await answer("h1"); await answer("Medidas fluidas"); await answer("Consultas de medios"); await answer("Para describirla a quien no la ve");
  await page.getByRole("button", { name: "Enviar respuestas" }).click();
  await expect(page.getByText("Aprobaste el cuestionario.")).toBeVisible();
  await page.getByRole("link", { name: "Ver mi certificado" }).first().click();
  await expect(page.getByText("Certificado auténtico")).toBeVisible();
  await expect(page.getByText("Elena Șerban Őri", { exact: true })).toBeVisible();
  const url = page.url();
  expect(await mailLink("elena@example.com", /Completaste/)).toBe(url);

  // Cualquiera lo verifica, escribiendo el código como pueda.
  const guest = await browser.newPage(session("10.97.0.1"));
  await guest.goto("/certificados");
  await guest.getByLabel("Código").fill(url.split("/").pop()!.toLowerCase().replaceAll("-", ""));
  await guest.getByRole("button", { name: "Verificar" }).click();
  await expect(guest).toHaveURL(url);
  const pdf = await guest.request.get(`${url}/pdf`);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await guest.goto("/certificados/AAAA-BBBB-CCCC");
  await expect(guest.getByText("No existe ese certificado")).toBeVisible();
  await guest.close();

  // Reseña desde la clase.
  await page.goto("/aprender/publica-tu-primera-web-desde-cero");
  await page.getByRole("tab", { name: "Reseña" }).click();
  await page.getByRole("button", { name: "Publicar reseña" }).click();
  await expect(page.getByText("Elige de 1 a 5 estrellas.")).toBeVisible();
  await page.getByLabel("4 estrellas").check({ force: true });
  await page.getByLabel("Qué te pareció").fill("Avancé a mi ritmo y publiqué mi sitio.");
  await page.getByRole("button", { name: "Publicar reseña" }).click();
  await expect(page.getByText("Reseña guardada.")).toBeVisible();
  await page.goto("/cursos/publica-tu-primera-web-desde-cero");
  await expect(page.getByText("Avancé a mi ritmo y publiqué mi sitio.")).toBeVisible();
});

test("video con acceso manual: posición, subtítulos, notas, preguntas y retiro", async ({ page, browser }) => {
  test.setTimeout(75_000);
  page.on("dialog", (d) => d.accept());
  const [teacher, admin] = [await browser.newPage(session("10.97.1.1")), await browser.newPage(session("10.97.1.2"))];
  admin.on("dialog", (d) => d.accept());
  const slug = "analisis-de-datos-con-python";

  // La instructora agrega un video con subtítulos a su curso publicado.
  await enter(teacher, "ines@example.com");
  await teacher.goto("/instructor");
  await teacher.locator("h2 a", { hasText: "Análisis de datos con Python" }).click();
  await teacher.getByRole("link", { name: "Temario", exact: true }).click();
  await teacher.getByRole("button", { name: /Agregar clase a/ }).first().click();
  await teacher.getByLabel("Título de la clase nueva").fill("Mira los datos");
  await teacher.getByLabel("Tipo de clase").selectOption({ label: "Video" });
  await teacher.getByRole("button", { name: "Crear clase" }).click();
  await teacher.locator('input[aria-label="Subir video"]').setInputFiles("e2e/fixtures/larga.webm");
  await expect(teacher.getByText(/larga\.webm, 30 s/)).toBeVisible();
  await teacher.locator('input[aria-label="Subir subtítulos"]').setInputFiles("e2e/fixtures/clase.srt");
  await expect(teacher.getByText("clase.srt")).toBeVisible();
  await teacher.getByLabel(/Visible/).check();
  await teacher.getByRole("button", { name: "Guardar y publicar" }).click();
  await expect(teacher.getByText(/^Guardado a las/)).toBeVisible();
  const lesson = `/aprender/${slug}/${teacher.url().split("/").pop()}`;

  // Sin acceso se llega a la ficha; con inscripción manual, a la clase.
  await enter(page, "bruno@example.com");
  await page.goto(lesson);
  await expect(page).toHaveURL(new RegExp(`/cursos/${slug}$`));
  await signInAdmin(admin, "accesos@example.com");
  await admin.goto("/admin/usuarios?q=bruno");
  await admin.getByRole("link", { name: "Bruno Gil" }).click();
  await admin.getByLabel("Inscribir en un curso").selectOption({ label: "Análisis de datos con Python" });
  await admin.getByRole("button", { name: "Inscribir", exact: true }).click();
  await expect(admin.getByRole("button", { name: "Retirar acceso" })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Avisos, 1 sin leer" }).click();
  await expect(page.getByText("Ya tienes acceso a “Análisis de datos con Python”")).toBeVisible();
  await page.goto(lesson);
  const video = page.locator("video");
  const src = (await video.getAttribute("src"))!;
  const track = (await video.locator("track").getAttribute("src"))!;
  const vtt = await page.request.get(track);
  expect([vtt.headers()["content-type"], await vtt.text()]).toEqual(["text/vtt; charset=utf-8", expect.stringContaining("00:00:00.500 --> 00:00:03.000\nPrimera línea")]);
  expect((await browser.newContext(session("10.97.1.3")).then((c) => c.request.get(src))).status()).toBe(404);

  // El video lleva el correo de quien mira y no se entrega a una pestaña ni a un enlace de descarga.
  await expect(page.getByTestId("marca")).toHaveText("bruno@example.com");
  for (const [use, status] of [["document", 404], ["empty", 404], ["video", 200]] as const) expect((await page.request.get(src, { headers: { "sec-fetch-dest": use } })).status(), use).toBe(status);
  await page.getByRole("button", { name: "Pantalla completa" }).click();
  await expect(page.getByRole("button", { name: "Salir de pantalla completa" })).toBeVisible();
  await expect(page.getByTestId("marca")).toBeInViewport();
  await page.getByRole("button", { name: "Salir de pantalla completa" }).click();
  await expect(page.getByRole("button", { name: "Pantalla completa", exact: true })).toBeVisible();

  // Al volver se retoma la posición, y guardar algo no mueve el video.
  const at = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
  const ready = () => expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1);
  await ready();
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/progreso") && r.request().postData()!.includes('"position":1'));
  await video.evaluate(async (v: HTMLVideoElement) => { v.muted = true; v.currentTime = 12; await v.play(); v.pause(); });
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect.poll(at).toBeGreaterThanOrEqual(12);

  // Nota con el momento del video, y vuelta a ese punto.
  await ready();
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 2; });
  await page.getByRole("tab", { name: "Notas" }).click();
  await page.getByLabel("Nota nueva").fill("Revisar este gráfico");
  await page.getByRole("button", { name: "Guardar nota" }).click();
  await expect(page.getByRole("button", { name: "Ir al minuto 0:02 del video" })).toBeVisible();
  await page.waitForTimeout(300);
  expect(await at()).toBeLessThan(5);
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 0; });
  await page.getByRole("button", { name: "Ir al minuto 0:02 del video" }).click();
  await expect.poll(at).toBeGreaterThanOrEqual(2);
  // Al terminar se completa sola.
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 29; });
  await expect(page.getByText("Clase completada")).toBeVisible({ timeout: 10_000 });

  // Pregunta, respuesta de la instructora y aviso con enlace directo.
  await page.getByRole("tab", { name: "Preguntas" }).click();
  await page.getByRole("button", { name: "Hacer una pregunta" }).click();
  await page.getByLabel("Tu pregunta en una línea").fill("¿Qué unidad usa el eje?");
  await page.getByLabel("Detalles").fill("No veo la etiqueta. <b>¿Son minutos?</b>");
  await page.getByRole("button", { name: "Publicar pregunta" }).click();
  await expect(page.getByText("<b>¿Son minutos?</b>")).toBeVisible();
  await teacher.goto("/instructor/preguntas");
  await teacher.getByRole("button", { name: "Responder a ¿Qué unidad usa el eje?" }).click();
  await teacher.getByLabel("Tu respuesta").fill("Sí, son minutos.");
  await teacher.getByRole("button", { name: "Responder", exact: true }).click();
  await expect(teacher.getByText("¿Qué unidad usa el eje?")).toHaveCount(0);
  const mailed = await mailLink("bruno@example.com", /Nueva respuesta/);
  await page.goto("/avisos");
  await page.getByRole("link", { name: "Respondieron tu pregunta" }).click();
  await expect(page).toHaveURL(mailed);
  await expect(page.getByText("Sí, son minutos.")).toBeVisible();
  await teacher.goto("/instructor/alumnos");
  await teacher.getByRole("link", { name: /Análisis de datos con Python/ }).click();
  await expect(teacher.getByRole("heading", { name: "Bruno Gil" })).toBeVisible();
  await expect(teacher.getByText("bruno@example.com")).toHaveCount(0);

  // Al retirar el acceso se cortan la clase, el video y los subtítulos.
  await admin.getByRole("button", { name: "Retirar acceso" }).click();
  await expect(admin.getByText("Acceso retirado")).toBeVisible();
  for (const file of [src, track]) expect((await page.request.get(file)).status()).toBe(404);
  const invalid = await page.request.post("/api/progreso", { headers: { origin: "http://localhost:3100" }, data: { lessonId: "\0", position: 1, seconds: 5 } });
  expect(invalid.status()).toBe(400);
  const ping = await page.request.post("/api/progreso", { headers: { origin: "http://localhost:3100" }, data: { lessonId: lesson.split("/").pop(), position: 1, seconds: 5 } });
  expect(ping.status()).toBe(403);
  await page.goto(lesson);
  await expect(page).toHaveURL(new RegExp(`/cursos/${slug}$`));
  await Promise.all([teacher.close(), admin.close()]);
});

test("el área de estudio cabe en un teléfono y no muestra errores", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 740 });
  await enter(page, "lucia@example.com");
  await page.goto("/aprender/publica-tu-primera-web-desde-cero");
  const lesson = page.url();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.getByText("Temario", { exact: false }).first().click();
  const quiz = page.getByRole("link", { name: /Comprueba lo que aprendiste/ });
  await expect(quiz).toBeVisible();
  // En una ventana baja, el temario lateral se desplaza solo hasta la clase abierta.
  await quiz.click();
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.reload();
  await expect.poll(() => page.getByRole("navigation", { name: "Clases del curso" }).evaluate((nav) => {
    const link = nav.querySelector("[aria-current=page]")!.getBoundingClientRect(), box = nav.getBoundingClientRect();
    return nav.scrollTop > 0 && link.top >= box.top && link.bottom <= box.bottom + 1;
  })).toBe(true);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/aprender");
  const certificate = (await page.locator('a[href^="/certificados/"]').first().getAttribute("href"))!;
  for (const path of ["/aprender", lesson, "/avisos", "/certificados", certificate, "/cuenta"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

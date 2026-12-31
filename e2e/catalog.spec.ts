import { expect, test } from "./helpers";

test("buscar sin tildes, filtrar y abrir una muestra", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByLabel("Buscar cursos").fill("diseno");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/\/cursos\?q=diseno/);
  await expect(page.getByRole("heading", { name: "Sistemas de diseño que se usan" })).toBeVisible();

  await page.goto("/cursos");
  await page.getByLabel("Precio").selectOption("gratis");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page.getByText("1 curso", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Publica tu primera web desde cero" }).click();
  await page.getByRole("link", { name: "Ver clase de muestra" }).click();
  await expect(page.getByText("Una página web es un archivo de texto")).toBeVisible();
  await page.getByRole("button", { name: /Copiar/ }).click();
  await expect(page.getByRole("button", { name: /Copiado/ })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<h1>Mi primera página<\/h1>\r?\n/);
});

test("una dirección con caracteres inválidos se rechaza sin error interno", async ({ request }) => {
  for (const path of ["/cursos?q=%00", "/cursos/%00", "/cursos/%E0%A4%A", "/certificados/%00"]) expect((await request.get(path)).status(), path).toBe(400);
  expect((await request.get("/cursos?q=100%25")).status()).toBe(200);
});

test("un curso sin publicar no se ve, ni en el sitemap", async ({ page, request }) => {
  const response = await page.goto("/cursos/automatiza-tareas-con-scripts");
  expect(response!.status()).toBe(404);
  await page.goto("/cursos?q=automatiza");
  await expect(page.getByText("No encontramos cursos así")).toBeVisible();
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("automatiza");
});

test("parámetros extraños no rompen el catálogo", async ({ page }) => {
  for (const q of ["?pagina=99999", "?nivel=X&orden=Y&precio=Z", "?q=%25", "?q=%27%22%3Cscript%3E&q=b", "?q=%5C"]) {
    expect((await page.goto(`/cursos${q}`))!.status(), q).toBe(200);
  }
});

test("la política de contenido no bloquea la página y hay datos estructurados", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  const response = await page.goto("/cursos/sql-para-responder-preguntas");
  expect(response!.headers()["content-security-policy"]).toContain("'nonce-");
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(data).toMatchObject({ "@type": "Course", name: "SQL para responder preguntas" });
  await page.getByRole("button", { name: "Cambiar entre tema" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(problems).toEqual([]);
});

test("a 360 px nada se desborda y el menú funciona con teclado", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/cursos", "/cursos/interfaces-con-react-y-typescript", "/categorias/datos", "/instructores/marina-solis", "/ensenar", "/ingresar"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
  await page.getByRole("button", { name: "Abrir menú" }).press("Enter");
  await expect(page.getByRole("navigation", { name: "Menú" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
});

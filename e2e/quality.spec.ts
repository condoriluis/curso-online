import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, signIn, signInAdmin, test } from "./helpers";

const WIDTHS = [360, 768, 1024, 1280, 1440, 1920];
/** WCAG 2.2 AA en claro y oscuro, y sin desplazamiento lateral en los anchos definidos. */
async function review(page: Page, paths: string[]) {
  const problems: string[] = [];
  for (const path of paths) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      problems.push(...violations.map((v) => `${path} (${colorScheme}) ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`));
    }
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      if ((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 0) problems.push(`${path}: se desborda a ${width} px`);
    }
  }
  expect(problems).toEqual([]);
}

test("accesibilidad y anchos: sitio público", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/cursos/publica-tu-primera-web-desde-cero");
  const lessonWithCode = await page.getByRole("link", { name: "Ver clase de muestra" }).getAttribute("href");
  await review(page, [lessonWithCode!, "/", "/cursos", "/cursos/analisis-de-datos-con-python", "/planes", "/categorias", "/instructores/marina-solis", "/ingresar", "/registro", "/certificados", "/terminos", "/contacto"]);
});

test("accesibilidad y anchos: estudiante e instructora", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, "marina@example.com");
  await expect(page).toHaveURL(/\/cuenta$/);
  await page.goto("/instructor");
  const course = await page.locator('a[href^="/instructor/cursos/"]').first().getAttribute("href");
  await review(page, ["/cuenta", "/cuenta/seguridad", "/aprender", "/carrito", "/pedidos", "/avisos", "/instructor", course!, "/instructor/alumnos", "/instructor/preguntas", "/instructor/ganancias"]);
});

test("accesibilidad y anchos: administración", async ({ page }) => {
  test.setTimeout(90_000);
  await signInAdmin(page, "calidad@example.com");
  await review(page, ["/admin", "/admin/usuarios", "/admin/instructores", "/admin/cursos", "/admin/pedidos", "/admin/suscripciones", "/admin/cupones", "/admin/retiros", "/admin/reportes", "/admin/moderacion?ver=resenas", "/admin/contenido", "/admin/ajustes", "/admin/categorias", "/admin/auditoria"]);
});

test("el servidor limita el nombre aunque se salte el formulario", async ({ page }) => {
  await signIn(page, "calidad2@example.com");
  await expect(page).toHaveURL(/\/cuenta$/);
  const send = (name: string) => page.request.post("/api/auth/update-user", { headers: { origin: "http://localhost:3100" }, data: { name } });
  expect((await send("a ".repeat(100_000))).ok()).toBe(true);
  expect((await (await page.request.get("/api/mis-datos")).json()).perfil.nombre).toHaveLength(80);
  expect((await send("   ")).status()).toBe(400);
});

test("una persona descarga sus datos y elimina su cuenta", async ({ page }) => {
  expect((await page.request.get("/api/mis-datos")).status()).toBe(401);
  expect(await (await page.request.get("/api/salud")).json()).toEqual({ ok: true });
  await signIn(page, "despedida@example.com");
  await expect(page).toHaveURL(/\/cuenta$/);
  expect((await (await page.request.get("/api/mis-datos")).json()).perfil.correo).toBe("despedida@example.com");
  await page.getByText("Quiero eliminar mi cuenta").click();
  const typed = page.getByLabel("Escribe despedida@example.com para confirmar");
  await typed.fill("otro@example.com");
  await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  await expect(page.getByText("Escribe tu correo tal como aparece arriba.")).toBeVisible();
  await typed.fill("despedida@example.com");
  await page.getByRole("button", { name: "Eliminar mi cuenta" }).click();
  await expect(page).toHaveURL("http://localhost:3100/");
  await expect(page.getByRole("link", { name: "Ingresar" }).first()).toBeVisible();
  await signIn(page, "despedida@example.com");
  await expect(page).toHaveURL(/ingresar/);
  await expect(page.getByRole("alert").first()).toBeVisible();
});

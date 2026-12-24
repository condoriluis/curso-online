// Arranca el sitio detrás de la dirección que da Codespaces y muestra aquí los correos que enviaría.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, watch } from "node:fs";
import http from "node:http";

process.loadEnvFile(".env");
const url = new URL(process.env.APP_URL);
if (await fetch("http://localhost:3000/api/salud").then((r) => r.ok, () => false)) {
  console.log(`El sitio ya está en marcha: ${url.origin}`);
  process.exit();
}

// Codespaces cambia el origen por localhost, y el sitio solo acepta el suyo.
const own = new Set([url.origin, "http://localhost:3000", "https://localhost:3000"]);
const server = http.createServer((req, res) => {
  const headers = { ...req.headers, host: url.host, "x-forwarded-host": url.host, "x-forwarded-proto": url.protocol.slice(0, -1) };
  if (own.has(headers.origin)) headers.origin = url.origin;
  const forward = http.request({ port: 3001, path: req.url, method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  forward.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end("El sitio está arrancando. Recarga en unos segundos."); });
  res.on("close", () => forward.destroy());
  req.pipe(forward);
});

const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3001"], { stdio: ["ignore", "ignore", "inherit"] });
site.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => site.kill());
while (!(await fetch("http://localhost:3001/api/salud").then((r) => r.ok, () => false))) await new Promise((r) => setTimeout(r, 500));

mkdirSync(process.env.MAIL_DIR, { recursive: true });
const seen = new Set();
watch(process.env.MAIL_DIR, (_, file) => {
  if (!file || seen.has(file)) return;
  seen.add(file);
  setTimeout(() => {
    try {
      const mail = JSON.parse(readFileSync(`${process.env.MAIL_DIR}/${file}`, "utf8"));
      console.log(`\nCorreo para ${mail.to}: ${mail.subject}\n${mail.url ?? mail.text}`);
    } catch { seen.delete(file); }
  }, 200);
});

server.listen(3000, () => console.log(`
Curso Online está en marcha: ${url.origin}

  Administración  admin@example.com
  Instructora     marina@example.com
  Estudiante      lucia@example.com
  Contraseña de todas: curso-demo-2026

Los correos aparecen aquí. Para detenerlo, Ctrl + C.
`));

import { expect, it } from "vitest";
import { parseEnv } from "@/env";

const base = { DATABASE_URL: "postgresql://u:p@localhost/x", APP_URL: "https://curso.example/", AUTH_SECRET: "x".repeat(32) };

it("acepta una configuración local mínima", () => expect(parseEnv(base).APP_URL).toBe("https://curso.example"));
it("nombra lo que falta sin mostrar valores", () => {
  expect(() => parseEnv({ ...base, AUTH_SECRET: "corto-secreto" })).toThrow(/AUTH_SECRET/);
  expect(() => parseEnv({ ...base, AUTH_SECRET: "corto-secreto" })).not.toThrow(/corto-secreto/);
});
it("exige correo en producción", () => expect(() => parseEnv({ ...base, NODE_ENV: "production" })).toThrow(/SMTP_URL/));
it("exige las dos claves de Google", () => expect(() => parseEnv({ ...base, GOOGLE_CLIENT_ID: "a" })).toThrow(/GOOGLE/));

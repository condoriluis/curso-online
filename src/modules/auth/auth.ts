import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { env } from "@/env";
import { refresh } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { sendMail } from "@/modules/mail";
import { closeOldSessions } from "./devices";
import { allow, forget } from "./limits";

/** Better Auth no limita el nombre, que aparece en páginas públicas y certificados. */
function profile<T extends { name?: unknown; image?: unknown }>(user: T) {
  const data: T = { ...user };
  if (user.name !== undefined) {
    data.name = String(user.name).replace(/\s+/g, " ").trim().slice(0, 80);
    if (!data.name) throw new APIError("BAD_REQUEST", { code: "INVALID_NAME", message: "Escribe tu nombre" });
  }
  if (user.image && String(user.image).length > 500) data.image = null;
  return { data };
}
/** Por correo y cada 15 minutos: contraseñas equivocadas y mensajes que enviamos. */
const ATTEMPTS = 20, MAILS = 3;
/** Las únicas entradas que pasan por la verificación en dos pasos, obligatoria para administrar. */
const ADMIN_ENTRY = /^\/(sign-in\/email|two-factor\/.+|change-password)$/;

function create() {
  const e = env();
  return betterAuth({
    appName: e.APP_NAME,
    baseURL: e.APP_URL,
    secret: e.AUTH_SECRET,
    trustedOrigins: [e.APP_URL],
    database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
    user: {
      additionalFields: {
        role: { type: "string", input: false, defaultValue: "USER" },
        status: { type: "string", input: false, defaultValue: "ACTIVE" },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      // Con la contraseña nueva, los intentos fallidos anteriores ya no cuentan.
      onPasswordReset: async ({ user }) => { await forget(db, "ingreso", user.email); },
      sendResetPassword: async ({ user, url }) => {
        if (await allow(db, "clave", user.email, MAILS)) await sendMail({
          to: user.email,
          subject: "Crea una contraseña nueva",
          text: "Recibimos un pedido para cambiar tu contraseña. El enlace vence en una hora. Si no fuiste tú, ignora este mensaje.",
          url,
          action: "Crear contraseña",
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        if (await allow(db, "confirmar", user.email, MAILS)) await sendMail({
          to: user.email,
          subject: "Confirma tu correo",
          text: "Confirma tu correo para activar tu cuenta. El enlace vence en una hora.",
          url,
          action: "Confirmar correo",
        });
      },
    },
    socialProviders:
      e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET
        ? { google: { clientId: e.GOOGLE_CLIENT_ID, clientSecret: e.GOOGLE_CLIENT_SECRET } }
        : {},
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/email" && typeof ctx.body?.email === "string" && !(await allow(db, "ingreso", ctx.body.email, ATTEMPTS))) {
          throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_ATTEMPTS", message: "Demasiados intentos" });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/email" && !(ctx.context.returned instanceof APIError)) await forget(db, "ingreso", String(ctx.body.email));
      }),
    },
    databaseHooks: {
      user: {
        create: { before: async (user) => profile(user) },
        update: {
          before: async (user) => profile(user),
          // El nombre del instructor forma parte del texto de búsqueda de sus cursos.
          after: async (user) => {
            const courses = await db.courseInstructor.findMany({ where: { userId: user.id }, select: { courseId: true } });
            for (const c of courses) await db.$transaction((tx) => refresh(tx, c.courseId));
          },
        },
      },
      session: {
        create: {
          before: async (session, ctx) => {
            const user = await db.user.findUnique({
              where: { id: session.userId },
              select: { role: true, status: true },
            });
            if (!user || user.status !== "ACTIVE") {
              throw new APIError("FORBIDDEN", { code: "ACCOUNT_SUSPENDED", message: "Cuenta suspendida" });
            }
            if (user.role === "ADMIN" && !ADMIN_ENTRY.test(ctx?.path ?? "")) {
              throw new APIError("FORBIDDEN", { code: "ADMIN_NEEDS_PASSWORD", message: "Ingresa con contraseña" });
            }
          },
          after: async (session) => closeOldSessions(db, session.userId, session.id, e.MAX_DEVICES),
        },
      },
    },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 100 },
    advanced: {
      useSecureCookies: e.APP_URL.startsWith("https://"),
      ipAddress: { ipAddressHeaders: [e.CLIENT_IP_HEADER] },
    },
    plugins: [twoFactor({ issuer: e.APP_NAME }), nextCookies()],
  });
}

let instance: ReturnType<typeof create> | undefined;
export const auth = () => (instance ??= create());
export const googleEnabled = () => Boolean(env().GOOGLE_CLIENT_ID);

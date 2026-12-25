import { z } from "zod";

const optional = z.string().optional().transform((v) => v || undefined);

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    APP_URL: z.url({ protocol: /^https?$/ }).transform((v) => v.replace(/\/+$/, "")),
    /** Nombre que muestra la app de códigos al activar los dos pasos. */
    APP_NAME: z.string().min(1).default("Lucho dev"),
    AUTH_SECRET: z.string().min(32, "usa 32 caracteres o más"),
    SMTP_URL: optional,
    MAIL_FROM: z.string().default("Lucho dev <no-responder@example.com>"),
    /** Solo para pruebas: guarda los correos en disco también en modo producción. */
    MAIL_DIR: optional,
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    /** Carpeta privada para portadas, videos y materiales. */
    STORAGE_DIR: z.string().min(1).default("storage"),
    MAX_VIDEO_MB: z.coerce.number().int().positive().default(2048),
    /** Sesiones abiertas a la vez por cuenta. Al pasarse, se cierra la más antigua. */
    MAX_DEVICES: z.coerce.number().int().positive().default(3),
    /** Espacio total que puede ocupar cada instructor. */
    INSTRUCTOR_QUOTA_GB: z.coerce.number().positive().default(50),
    /** Clave compartida con el adaptador de la pasarela. Sin ella, la ruta de avisos no existe. */
    PAYMENT_WEBHOOK_SECRET: optional.refine((v) => !v || v.length >= 32, "usa 32 caracteres o más"),
    PAYMENT_PROVIDER: z.string().regex(/^[a-z0-9-]{2,30}$/).refine((v) => v !== "manual").default("pasarela"),
    CLIENT_IP_HEADER: z.string().default("x-forwarded-for"),
  })
  .refine((e) => e.NODE_ENV !== "production" || e.SMTP_URL || e.MAIL_DIR, {
    path: ["SMTP_URL"],
    message: "es obligatoria en producción",
  })
  .refine((e) => Boolean(e.GOOGLE_CLIENT_ID) === Boolean(e.GOOGLE_CLIENT_SECRET), {
    path: ["GOOGLE_CLIENT_SECRET"],
    message: "define las dos variables de Google o ninguna",
  });

export type Env = z.infer<typeof schema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
  throw new Error(`Configuración incompleta. Revisa tu archivo .env:\n${lines.join("\n")}`);
}

let cached: Env | undefined;
/** Se evalúa al usarse, no al importar, para poder compilar sin las claves. */
export const env = () => (cached ??= parseEnv(process.env));

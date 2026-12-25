"use client";
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no coinciden.",
  EMAIL_NOT_VERIFIED: "Falta confirmar tu correo. Te enviamos un enlace nuevo.",
  INVALID_PASSWORD: "La contraseña actual no es correcta.",
  PASSWORD_TOO_SHORT: "Usa al menos 10 caracteres.",
  INVALID_TOKEN: "El enlace venció o ya se usó. Pide uno nuevo.",
  INVALID_CODE: "El código no es correcto. Prueba con el que ves ahora en tu aplicación.",
  INVALID_BACKUP_CODE: "Ese código de respaldo no es válido o ya se usó.",
  INVALID_TWO_FACTOR_COOKIE: "Pasó demasiado tiempo. Vuelve a ingresar tu contraseña.",
  ACCOUNT_SUSPENDED: "Esta cuenta está suspendida. Escríbenos para revisarla.",
  SESSION_NOT_FRESH: "Por seguridad, vuelve a ingresar antes de hacer este cambio.",
};

export function authMessage(error: { code?: string; status: number } | null) {
  if (error?.status === 429) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  return messages[error?.code ?? ""] ?? "No se pudo completar. Revisa los datos y vuelve a intentarlo.";
}

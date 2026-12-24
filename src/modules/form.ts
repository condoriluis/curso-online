import { z } from "zod";

export type FormResult = { ok: boolean; message: string; fields?: Record<string, string> };
export type FormState = FormResult | null;

export const failure = (message: string, fields?: Record<string, string>): FormResult => ({ ok: false, message, fields });
export const success = (message: string): FormResult => ({ ok: true, message });

export function parseForm<T extends z.ZodObject>(
  schema: T,
  form: FormData,
): { data: z.infer<T>; error: null } | { data: null; error: FormResult } {
  const result = schema.safeParse(Object.fromEntries(form));
  if (result.success) return { data: result.data, error: null };
  const fields: Record<string, string> = {};
  for (const i of result.error.issues) fields[String(i.path[0])] ??= i.message;
  return { data: null, error: failure("Revisa los campos marcados.", fields) };
}

export const isUnique = (e: unknown) => (e as { code?: string })?.code === "P2002";

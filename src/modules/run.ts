import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { currentUser, type CurrentUser } from "@/modules/auth/session";
import { RuleError } from "@/modules/authoring/service";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; message: string; field?: string };

/** Valida, ejecuta y traduce errores. No redirige: perder la sesión no debe borrar lo escrito. */
export async function run<I extends z.ZodType, T>(schema: I, input: unknown, work: (user: CurrentUser, data: z.output<I>) => Promise<T>): Promise<Result<T>> {
  const user = await currentUser();
  if (!user) return { ok: false, message: "Tu sesión terminó. Ingresa en otra pestaña y vuelve a intentarlo." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    return { ok: false, message: issue.message, field: issue.path.join(".") || undefined };
  }
  try {
    const data = await work(user, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message, field: e.field };
    console.error("Falló una acción", e);
    return { ok: false, message: "No pudimos guardar el cambio. Vuelve a intentarlo." };
  }
}

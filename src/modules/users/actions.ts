"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { failure, parseForm, success, type FormState } from "@/modules/form";
import { sendMails } from "@/modules/notices";
import { run } from "@/modules/run";
import { deleteAccount } from "./personal";
import { changeUser, RuleError } from "./service";

const schema = z.object({
  id: z.string().min(1),
  change: z.enum(["make-admin", "remove-admin", "suspend", "reactivate", "revoke-sessions"]),
});

const done = {
  "make-admin": "Ahora es administrador. Deberá ingresar de nuevo y activar la verificación en dos pasos.",
  "remove-admin": "Ya no es administrador.",
  suspend: "Cuenta suspendida y sesiones cerradas.",
  reactivate: "Cuenta reactivada.",
  "revoke-sessions": "Sesiones cerradas.",
};

export async function updateUser(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("/admin/usuarios");
  const { data, error } = parseForm(schema, form);
  if (error) return failure("Acción no válida.");
  try {
    await changeUser(db, admin.id, data.id, data.change);
  } catch (e) {
    if (e instanceof RuleError) return failure(e.message);
    throw e;
  }
  revalidatePath("/admin/usuarios");
  return success(done[data.change]);
}

/** Al terminar, la persona queda sin sesión. */
export const deleteMyAccount = async (email: string) => run(z.string().max(320), email, async (user, typed) => {
  const to = await deleteAccount(db, user.id, user.sessionId, typed);
  await sendMails([{ to, subject: "Eliminamos tu cuenta", text: "Borramos tu perfil, notas y certificados. Conservamos el registro de tus compras, sin tu nombre ni tu correo en la cuenta, porque la contabilidad lo exige. Si no fuiste tú, responde a este mensaje cuanto antes." }]);
  return null;
});

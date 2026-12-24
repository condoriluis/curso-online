import { canTeach } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { csvResponse } from "@/modules/csv";
import { allMovements, entryText, entryType } from "@/modules/earnings/queries";

export async function GET() {
  const user = await currentUser();
  if (!user || !canTeach(user)) return new Response("No tienes permiso para esto.", { status: 403 });
  return csvResponse("mis-ganancias", [["Fecha", "Tipo", "Detalle", "Monto en Bs", "Disponible desde"], ...(await allMovements(user.id)).map((e) => [e.createdAt, entryType(e), entryText(e), e.amount / 100, e.availableAt])]);
}

import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { personalData } from "@/modules/users/personal";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Ingresa para descargar tus datos.", { status: 401 });
  return new Response(JSON.stringify(await personalData(db, user.id), null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="mis-datos.json"', "Cache-Control": "private, no-store" } });
}

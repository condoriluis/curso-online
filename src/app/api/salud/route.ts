import { db } from "@/modules/db";

export const dynamic = "force-dynamic";
/** Para el monitoreo: 200 si la aplicación y la base responden. */
export async function GET() {
  const ok = await db.$queryRaw`SELECT 1`.then(() => true, (e) => { console.error("La base no responde", e); return false; });
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { db } from "@/modules/db";
import { deliver } from "@/modules/sales/mails";
import { gatewayEvent } from "@/modules/sales/schemas";
import { confirmGateway } from "@/modules/sales/service";

/**
 * Aviso de pago confirmado, en formato propio. El adaptador de cada pasarela verifica la firma de esta,
 * traduce su aviso y lo reenvía aquí. Firma: HMAC-SHA256 en hexadecimal de "<x-fecha>.<cuerpo>".
 */
export async function POST(request: Request) {
  const { PAYMENT_WEBHOOK_SECRET: secret, PAYMENT_PROVIDER: provider } = env();
  if (!secret) return new Response(null, { status: 404 });
  const body = await request.text();
  const at = request.headers.get("x-fecha") ?? "", sent = Buffer.from(request.headers.get("x-firma") ?? "", "hex");
  const expected = createHmac("sha256", secret).update(`${at}.${body}`).digest();
  // La fecha firmada impide reutilizar más tarde un aviso capturado.
  if (sent.length !== expected.length || !timingSafeEqual(sent, expected) || !(Math.abs(Date.now() / 1000 - Number(at)) <= 300)) return new Response(null, { status: 401 });
  let json: unknown;
  try { json = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const event = gatewayEvent.safeParse(json);
  if (!event.success) return new Response(null, { status: 400 });
  const { result, posts } = await confirmGateway(db, { ...event.data, provider });
  if (result === "mismatch" || result === "unknown-order") console.error("Aviso de pago sin aplicar", { result, eventId: event.data.eventId });
  await deliver(posts);
  return Response.json({ result });
}

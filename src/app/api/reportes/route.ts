import { canUseAdmin } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { csvResponse } from "@/modules/csv";
import { byInstructor, byPeriod, byProduct, net, soldItems } from "@/modules/reports/queries";
import { readRange } from "@/modules/reports/range";

const bs = (cents: number) => cents / 100;
export async function GET(request: Request) {
  if (!canUseAdmin(await currentUser())) return new Response("No tienes permiso para esto.", { status: 403 });
  const q = new URL(request.url).searchParams, range = readRange(q.get("desde"), q.get("hasta")), name = (s: string) => `${s}-${range.first}-${range.last}`;
  const columns = ["Bruto", "Descuentos", "Reembolsos", "Neto"];
  const sums = (r: Parameters<typeof net>[0]) => [bs(r.gross), bs(r.discount), bs(r.refunds), bs(net(r))];
  switch (q.get("vista")) {
    case "periodo": return csvResponse(name("ventas"), [[range.unit === "day" ? "Día" : "Mes", "Pedidos", ...columns], ...(await byPeriod(range)).map((r) => [range.unit === "day" ? r.bucket : r.bucket.slice(0, 7), r.orders, ...sums(r)])]);
    case "productos": return csvResponse(name("productos"), [["Producto", "Vendidos", ...columns], ...(await byProduct(range)).map((r) => [r.title, r.sold, ...sums(r)])]);
    case "instructores": return csvResponse(name("instructores"), [["Instructor", "Ventas", "Suscripciones", "Reembolsos", "Ajustes", "Ganancia", "Retiros"], ...(await byInstructor(range)).map((r) => [r.name, ...[r.sales, r.subscriptions, r.refunds, r.adjustments, r.total, r.payouts].map(bs)])]);
    case "detalle": return csvResponse(name("detalle"), [["Fecha", "Pedido", "Persona", "Correo", "Factura a nombre de", "NIT o CI", "Producto", "Precio", "Descuento", "Cobrado", "Cupón", "Operación", "Reembolsado"],
      ...(await soldItems(range)).map((i) => [i.order.paidAt, i.order.number, i.order.user.name, i.order.user.email, i.order.billingName, i.order.billingTaxId, i.title, bs(i.price), bs(i.discount), bs(i.price - i.discount), i.order.couponCode, i.order.payments[0]?.reference ?? "", bs(i.refunds.reduce((s, r) => s + r.amount, 0))])]);
    default: return new Response("Elige un reporte.", { status: 400 });
  }
}

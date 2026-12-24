import { money } from "@/modules/format";
import { Tag } from "../kit";

const names = { PENDING: "Falta el pago", PAID: "Pagado", EXPIRED: "Vencido", CANCELLED: "Cancelado", REFUNDED: "Reembolsado" };
export function OrderStatus({ status, inReview }: { status: keyof typeof names; inReview: boolean }) {
  return <Tag strong={status === "PAID" || inReview}>{inReview ? "Comprobante en revisión" : names[status]}</Tag>;
}
export const paymentNames = { IN_REVIEW: "En revisión", APPROVED: "Aprobado", REJECTED: "No confirmado" };

/** "Gratis" sirve para un precio, no para una suma. */
export const sum = (cents: number, currency: string) => (cents ? money(cents, currency) : "Bs 0");

export function Totals({ subtotal, discount, total, currency, coupon }: { subtotal: number; discount: number; total: number; currency: string; coupon?: string | null }) {
  return (
    <dl className="num">
      {discount > 0 && <><div className="flex justify-between py-1.5"><dt className="text-soft">Subtotal</dt><dd>{sum(subtotal, currency)}</dd></div>
        <div className="flex justify-between py-1.5"><dt className="text-soft">Cupón {coupon}</dt><dd>−{sum(discount, currency)}</dd></div></>}
      <div className="flex items-baseline justify-between py-1.5 text-lg font-semibold"><dt>Total</dt><dd className="font-display text-3xl font-bold">{sum(total, currency)}</dd></div>
    </dl>
  );
}
export const period = (months: number) => (months === 1 ? "al mes" : months === 12 ? "al año" : `cada ${months} meses`);

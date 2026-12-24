"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import * as a from "@/modules/sales/actions";
import { enroll } from "@/modules/learning/actions";
import { RunButton, useAction } from "../editor/action";
import { Check } from "../editor/forms";
import { buttonClass, Field, inputClass, Notice } from "../kit";
import { Totals } from "./status";

function Wide({ label, busy, work, to }: { label: string; busy: string; work: () => ReturnType<typeof enroll>; to: string }) {
  const router = useRouter();
  const { pending, error, act } = useAction();
  return <div><button type="button" className={`${buttonClass()} w-full`} disabled={pending} onClick={() => act(work, () => router.push(to))}>{pending ? busy : label}</button>{error && <p role="alert" className="mt-2 text-sm text-danger">{error.message}</p>}</div>;
}
export const Buy = ({ course }: { course: string }) => <Wide label="Comprar curso" busy="Agregando…" work={() => a.addToCart(course) as ReturnType<typeof enroll>} to="/carrito" />;
export const StartIncluded = ({ course, slug }: { course: string; slug: string }) => <Wide label="Empezar con mi suscripción" busy="Abriendo…" work={() => enroll(course)} to={`/aprender/${slug}`} />;

export function RemoveItem({ course, title }: { course: string; title: string }) {
  const { pending, error, act } = useAction();
  return <><button type="button" className="link text-sm text-soft" aria-label={`Quitar ${title}`} disabled={pending} onClick={() => act(() => a.removeFromCart(course))}>Quitar</button>{error && <p role="alert" className="text-sm text-danger">{error.message}</p>}</>;
}

type Quote = { subtotal: number; discount: number; total: number };
export function Checkout({ plan, initial, currency, policy }: { plan: string | null; initial: Quote; currency: string; policy: string }) {
  const router = useRouter();
  const [quote, setQuote] = useState(initial);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState("");
  const [accepted, setAccepted] = useState(false);
  const coupon = useAction(), order = useAction();
  const apply = (value: string) => coupon.act(() => a.applyCode(plan, value), (q) => { setQuote(q); setApplied(value.trim().toUpperCase()); });
  return (
    <div className="space-y-8">
      <form onSubmit={(e) => { e.preventDefault(); apply(code); }}>
        <Field label="Cupón (opcional)" name="code" error={coupon.error?.message} hint={applied ? `Aplicado: ${applied}` : undefined}>{(p) => (
          <div className="flex gap-2"><input {...p} maxLength={30} autoComplete="off" autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />
            {applied ? <button type="button" className={buttonClass("secondary")} disabled={coupon.pending} onClick={() => { setCode(""); apply(""); }}>Quitar</button> : <button className={buttonClass("secondary")} disabled={coupon.pending || !code.trim()}>Aplicar</button>}</div>
        )}</Field>
      </form>
      <form className="space-y-6" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        order.act(() => a.createOrder({ planId: plan, code: applied, expectedTotal: quote.total, billingName: f.get("billingName"), billingTaxId: f.get("billingTaxId"), accepted }), (number) => router.push(`/pedidos/${number}`));
      }}>
        <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="mb-3 font-semibold">Datos para la factura (opcional)</legend>
          <Field label="Nombre o razón social" name="billingName" maxLength={120} error={order.errorFor("billingName")} />
          <Field label="NIT o CI" name="billingTaxId" maxLength={20} error={order.errorFor("billingTaxId")} />
        </fieldset>
        <div className="border-y border-line py-3" aria-live="polite"><Totals {...quote} currency={currency} coupon={applied} /></div>
        <Check label="Acepto la política de reembolso" hint={policy} checked={accepted} onChange={setAccepted} />
        {order.error && !["billingName", "billingTaxId"].includes(order.error.field ?? "") && <Notice ok={false}>{order.error.message}</Notice>}
        <button className={`${buttonClass()} w-full sm:w-auto`} disabled={order.pending || !accepted}>{order.pending ? "Creando pedido…" : quote.total ? "Continuar al pago" : "Obtener acceso"}</button>
      </form>
    </div>
  );
}

/** Envía el archivo tal cual; el servidor lo valida y lo convierte. */
function useFile(url: (form: FormData) => string, done?: () => void) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget), file = form.get("file") as File;
    if (!file.size) return setState({ busy: false, error: "Elige un archivo." });
    if (file.size > 8 * 1024 ** 2) return setState({ busy: false, error: "El archivo supera el límite de 8 MB." });
    setState({ busy: true });
    try {
      const r = await fetch(url(form), { method: "POST", body: file });
      const error = r.ok ? undefined : ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No pudimos guardar el archivo. Vuelve a intentarlo.";
      setState({ busy: false, error });
      if (!error) { done?.(); router.refresh(); }
    } catch {
      setState({ busy: false, error: "Se cortó la conexión. Vuelve a intentarlo." });
    }
  }
  return { ...state, submit };
}
const fileClass = "block w-full rounded-md border border-field bg-panel p-2.5 file:mr-4 file:rounded-sm file:border-0 file:bg-tint file:px-3 file:py-2 file:font-semibold file:text-action";

export function ReceiptForm({ order }: { order: string }) {
  const f = useFile((form) => `/api/comprobantes?${new URLSearchParams({ pedido: order, operacion: String(form.get("reference")) })}`);
  return (
    <form className="max-w-xl space-y-5" onSubmit={f.submit}>
      <Field label="Foto, captura o PDF del comprobante" name="file" error={f.error}>{(p) => <input {...p} type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className={fileClass} />}</Field>
      <Field label="Número de operación (opcional)" name="reference" maxLength={60} hint="Aparece en el comprobante de tu banco. Ayuda a confirmarlo más rápido." />
      <button className={buttonClass()} disabled={f.busy}>{f.busy ? "Enviando…" : "Enviar comprobante"}</button>
    </form>
  );
}
export function QrForm({ qr }: { qr: string | null }) {
  const f = useFile(() => "/api/comprobantes");
  return (
    <form className="max-w-xl space-y-4" onSubmit={f.submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado, sin optimizar para que el QR quede nítido */}
      {qr && <img src={`/api/comprobantes/${qr}`} alt="QR de cobro actual" className="max-h-64 rounded-md border border-line bg-white p-3" />}
      <Field label={qr ? "Reemplazar QR" : "Imagen del QR"} name="file" error={f.error} hint="Descárgalo de la app de tu banco: sin monto fijo y con la vigencia más larga posible.">{(p) => <input {...p} type="file" required accept="image/jpeg,image/png,image/webp" className={fileClass} />}</Field>
      <div className="flex gap-3"><button className={buttonClass("primary", true)} disabled={f.busy}>{f.busy ? "Subiendo…" : "Subir QR"}</button>{qr && <RunButton kind="danger" label="Quitar QR" confirm="Quienes tengan pedidos abiertos dejarán de verlo. ¿Quitarlo?" run={a.removeQr} />}</div>
    </form>
  );
}

export const CancelOrder = ({ order }: { order: string }) => <RunButton label="Cancelar pedido" confirm="¿Cancelar este pedido? Si ya pagaste, envía el comprobante en lugar de cancelarlo." run={() => a.cancelOrder(order)} />;
export const CancelSubscription = () => <RunButton label="Cancelar suscripción" confirm="Conservas el acceso hasta que termine el período pagado. ¿Cancelar?" run={() => a.setSubscriptionCancelled(true)} />;
export const ResumeSubscription = () => <RunButton label="Reactivar suscripción" run={() => a.setSubscriptionCancelled(false)} />;

export function RefundRequest({ item }: { item: string }) {
  const { pending, error, act } = useAction();
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="link text-sm text-soft" onClick={() => setOpen(true)}>Pedir reembolso</button>;
  return (
    <form className="mt-3 max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); act(() => a.requestRefund(item, reason), () => setOpen(false)); }}>
      <Field label="¿Por qué lo pides?" name="reason" error={error?.message} hint="Si se aprueba, pierdes el acceso. Tu avance se conserva.">{(p) => <textarea {...p} autoFocus required rows={3} maxLength={1000} className={`${inputClass} py-3`} />}</Field>
      <div className="flex gap-2"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Enviando…" : "Enviar solicitud"}</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(false)}>Volver</button></div>
    </form>
  );
}

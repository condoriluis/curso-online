"use client";
import { useState } from "react";
import * as a from "@/modules/earnings/actions";
import type { Account } from "@/modules/earnings/schemas";
import { RunButton, useAction } from "../editor/action";
import { buttonClass, Field, inputClass, Notice } from "../kit";
import { Decide } from "../sales/admin";

export function AccountForm({ initial }: { initial: Account | null }) {
  const { pending, error, errorFor, act } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form className="max-w-2xl space-y-5" onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); act(() => a.savePayoutAccount(f), () => setSaved(true)); }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Banco" name="bank" required maxLength={80} defaultValue={initial?.bank} error={errorFor("bank")} />
        <Field label="Número de cuenta" name="number" required maxLength={40} autoComplete="off" defaultValue={initial?.number} error={errorFor("number")} />
        <Field label="Titular" name="holder" required maxLength={120} defaultValue={initial?.holder} error={errorFor("holder")} />
        <Field label="CI o NIT del titular" name="taxId" required maxLength={20} autoComplete="off" defaultValue={initial?.taxId} error={errorFor("taxId")} />
      </div>
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex items-center gap-4"><button className={buttonClass("secondary")} disabled={pending}>{pending ? "Guardando…" : "Guardar cuenta"}</button>{saved && <span role="status" className="text-soft">Cuenta guardada.</span>}</div>
    </form>
  );
}
export function PayoutForm({ available }: { available: string }) {
  const { pending, error, act } = useAction();
  return (
    <form className="flex max-w-md flex-wrap items-start gap-3" onSubmit={(e) => { e.preventDefault(); const amount = String(new FormData(e.currentTarget).get("amount")); act(() => a.requestPayout(amount)); }}>
      <div className="min-w-0 flex-1"><Field label="Monto en bolivianos" name="amount" inputMode="decimal" required defaultValue={available} error={error?.message} /></div>
      <button className={`${buttonClass()} mt-[1.875rem]`} disabled={pending}>{pending ? "Enviando…" : "Pedir retiro"}</button>
    </form>
  );
}
export const CancelPayout = ({ id }: { id: string }) => <RunButton label="Cancelar" confirm="El monto volverá a tu saldo disponible. ¿Cancelar el retiro?" run={() => a.cancelPayout(id)} />;
export const StartPayout = ({ id }: { id: string }) => <RunButton kind="primary" small={false} label="Empezar pago" run={() => a.startPayout(id)} />;
export const RejectPayout = ({ id }: { id: string }) => {
  const { pending, error, act } = useAction();
  return (
    <details><summary className="link w-fit cursor-pointer text-soft">Rechazar</summary>
      <form className="mt-4 max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); act(() => a.resolvePayout(id, false, reason)); }}>
        <Field id={`motivo-${id}`} label="Motivo" name="reason" required maxLength={300} error={error?.message} hint="Se envía por correo a quien lo pidió." />
        <button className={buttonClass("danger", true)} disabled={pending}>Rechazar retiro</button>
      </form>
    </details>
  );
};
export const ResolvePayout = ({ id, amount, name }: { id: string; amount: string; name: string }) => <Decide yes="Marcar como pagado" no="Rechazar" label="Referencia de la transferencia o motivo del rechazo" hint="Se envía por correo a quien lo pidió." confirm={`¿Ya transferiste ${amount} a ${name}? Se descontará de su saldo.`} run={(ok, c) => a.resolvePayout(id, ok, c)} />;

export function CommissionForm({ user, initial, general }: { user: string; initial: number | null; general: number }) {
  const { pending, error, act } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form className="max-w-md space-y-4" onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); const pct = String(new FormData(e.currentTarget).get("commissionPct")); act(() => a.setCommission(user, pct), () => setSaved(true)); }}>
      <Field label="Comisión propia (%)" name="commissionPct" type="number" min={0} max={100} defaultValue={initial ?? ""} error={error?.message} hint={`Vacío usa la general, ${general} %. Rige para los pedidos nuevos de los cursos de los que es titular.`} />
      <div className="flex items-center gap-4"><button className={buttonClass("primary", true)} disabled={pending}>Guardar comisión</button>{saved && <span role="status" className="text-soft">Guardada.</span>}</div>
    </form>
  );
}
export function AdjustForm({ user }: { user: string }) {
  const { pending, error, errorFor, act } = useAction();
  return (
    <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; if (window.confirm("Un ajuste no se borra: se corrige con otro. ¿Guardarlo?")) act(() => a.adjust(user, Object.fromEntries(new FormData(form))), () => form.reset()); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" name="sign">{(p) => <select {...p} className={inputClass}><option value="1">Sumar al saldo</option><option value="-1">Descontar del saldo</option></select>}</Field>
        <Field label="Monto en bolivianos" name="amount" inputMode="decimal" required error={errorFor("amount")} />
      </div>
      <Field label="Motivo" name="note" required maxLength={300} error={errorFor("note")} hint="Lo verá la persona en sus movimientos." />
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <button className={buttonClass("secondary", true)} disabled={pending}>Guardar ajuste</button>
    </form>
  );
}

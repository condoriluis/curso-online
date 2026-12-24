"use client";
import { useState, type FormEvent } from "react";
import * as a from "@/modules/sales/actions";
import type { Result } from "@/modules/run";
import { RunButton, useAction } from "../editor/action";
import { Check } from "../editor/forms";
import { buttonClass, Field, inputClass, Notice } from "../kit";

const area = `${inputClass} py-3`;

export function Decide({ yes, no, label, hint, confirm, run }: { yes: string; no: string; label: string; hint: string; confirm: string; run: (approve: boolean, comments: string) => Promise<Result> }) {
  const { pending, error, act } = useAction();
  const [comments, setComments] = useState("");
  return (
    <div className="max-w-xl space-y-4">
      <Field label={label} name="comments" hint={hint} error={error?.message}>{(p) => <textarea {...p} rows={3} maxLength={500} className={area} value={comments} onChange={(e) => setComments(e.target.value)} />}</Field>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass()} disabled={pending} onClick={() => { if (window.confirm(confirm)) act(() => run(true, comments)); }}>{yes}</button>
        <button type="button" className={buttonClass("danger")} disabled={pending} onClick={() => act(() => run(false, comments))}>{no}</button>
      </div>
    </div>
  );
}
export const ReviewPayment = ({ payment, total }: { payment: string; total: string }) => <Decide yes="Aprobar pago" no="Rechazar" label="Comentario" hint="Obligatorio si lo rechazas: se envía a quien pagó." confirm={`¿Verificaste en tu banco que llegaron ${total}? Se dará acceso de inmediato.`} run={(ok, c) => a.reviewPayment(payment, ok, c)} />;
export const DecideRefund = ({ refund, amount }: { refund: string; amount: string }) => <Decide yes="Confirmar devolución" no="No corresponde" label="Referencia de la devolución o motivo del rechazo" hint="El dinero se devuelve desde tu banco: hazlo antes de confirmar." confirm={`¿Ya devolviste ${amount}? Se retirará el acceso y se descontará la ganancia.`} run={(ok, c) => a.decideRefund(refund, ok, c)} />;

export function DirectRefund({ item }: { item: string }) {
  const { pending, error, errorFor, act } = useAction();
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="link text-sm text-soft" onClick={() => setOpen(true)}>Reembolsar</button>;
  return (
    <form className="mt-3 max-w-xl space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => a.refundItem(item, String(f.get("reason")), String(f.get("comments"))), () => setOpen(false)); }}>
      <Field label="Motivo" name="reason" required maxLength={1000} error={errorFor("reason")} />
      <Field label="Referencia de la devolución" name="comments" required maxLength={500} error={errorFor("comments")} hint="Devuelve el dinero desde tu banco antes de confirmar. Se retirará el acceso." />
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex gap-2"><button className={buttonClass("danger", true)} disabled={pending}>Confirmar reembolso</button><button type="button" className={buttonClass("secondary", true)} onClick={() => setOpen(false)}>Volver</button></div>
    </form>
  );
}

export function PlanForm({ plan }: { plan: { id: string; name: string; description: string; months: number; price: string; active: boolean } | null }) {
  const { pending, error, errorFor, act } = useAction();
  const [active, setActive] = useState(plan?.active ?? true);
  const [saved, setSaved] = useState(false);
  return (
    <form className="max-w-xl space-y-5" onChange={() => setSaved(false)} onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; act(() => a.savePlan(plan?.id ?? null, { ...Object.fromEntries(new FormData(form)), active }), () => { setSaved(true); if (!plan) form.reset(); }); }}>
      <Field id={`n-${plan?.id}`} label="Nombre" name="name" required maxLength={40} defaultValue={plan?.name} error={errorFor("name")} />
      <Field id={`d-${plan?.id}`} label="Descripción" name="description" maxLength={200} defaultValue={plan?.description} error={errorFor("description")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`m-${plan?.id}`} label="Meses que cubre" name="months" type="number" min={1} max={24} required defaultValue={plan?.months ?? 1} error={errorFor("months")} />
        <Field id={`p-${plan?.id}`} label="Precio en bolivianos" name="price" inputMode="decimal" required defaultValue={plan?.price} error={errorFor("price")} />
      </div>
      <Check label="A la venta" hint="Pausarlo no afecta a quienes ya pagaron." checked={active} onChange={setActive} />
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex items-center gap-4"><button className={buttonClass("primary", true)} disabled={pending}>{plan ? "Guardar plan" : "Crear plan"}</button>{saved && <span role="status" className="text-soft">Guardado.</span>}</div>
    </form>
  );
}

export const ToggleCoupon = ({ id, active }: { id: string; active: boolean }) => <RunButton label={active ? "Pausar" : "Activar"} run={() => a.setCouponActive(id, !active)} />;
export function CouponForm({ courses }: { courses: { id: string; title: string }[] }) {
  const { pending, error, errorFor, act } = useAction();
  const [type, setType] = useState("PERCENT");
  const [forPlans, setForPlans] = useState(false);
  return (
    <form className="max-w-xl space-y-5" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); act(() => a.createCoupon({ ...Object.fromEntries(f), courseIds: f.getAll("courseIds"), type, forPlans }), () => form.reset()); }}>
      <Field label="Código" name="code" required maxLength={30} autoComplete="off" error={errorFor("code")} hint="Letras, números y guiones. No distingue mayúsculas." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Descuento" name="type">{(p) => <select {...p} value={type} onChange={(e) => setType(e.target.value)}><option value="PERCENT">Porcentaje</option><option value="AMOUNT">Monto en bolivianos</option></select>}</Field>
        <Field label={type === "PERCENT" ? "Porcentaje" : "Monto"} name="value" inputMode="decimal" required error={errorFor("value")} />
        <Field label="Desde (opcional)" name="startsAt" type="date" error={errorFor("startsAt")} />
        <Field label="Hasta (opcional)" name="endsAt" type="date" error={errorFor("endsAt")} />
        <Field label="Usos en total (opcional)" name="maxUses" type="number" min={1} error={errorFor("maxUses")} />
        <Field label="Usos por persona" name="perUser" type="number" min={1} max={100} defaultValue={1} required error={errorFor("perUser")} />
      </div>
      <fieldset><legend className="font-semibold">Cursos</legend><p className="mb-3 text-sm text-soft">Si no marcas ninguno, sirve para todos.</p>
        <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border border-line p-4">{courses.map((c) => <label key={c.id} className="flex gap-3"><input type="checkbox" name="courseIds" value={c.id} className="mt-0.5 size-5 shrink-0 accent-(--c-action)" />{c.title}</label>)}</div></fieldset>
      <Check label="También sirve para suscripciones" checked={forPlans} onChange={setForPlans} />
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Creando…" : "Crear cupón"}</button>
    </form>
  );
}

type Settings = { bank: string; accountHolder: string; accountNumber: string; accountTaxId: string; instructions: string; orderHours: number; commissionPct: number; refundDays: number; refundMaxPct: number; graceDays: number; payoutMin: number; sellCourses: boolean };
const numbers = [["orderHours", "Horas para pagar un pedido"], ["commissionPct", "Comisión de la plataforma (%)"], ["refundDays", "Días para pedir un reembolso"], ["refundMaxPct", "Avance máximo para reembolsar (%)"], ["graceDays", "Días de gracia al vencer la suscripción"], ["payoutMin", "Retiro mínimo de instructores (Bs)"]] as const;
export function SettingsForm({ initial }: { initial: Settings }) {
  const { pending, error, errorFor, act } = useAction();
  const [saved, setSaved] = useState(false);
  const [sellCourses, setSellCourses] = useState(initial.sellCourses);
  return (
    <form className="max-w-2xl space-y-9" onChange={() => setSaved(false)} onSubmit={(e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget));
      act(() => a.updateSettings({ ...f, sellCourses, ...Object.fromEntries(numbers.map(([k]) => [k, f[k] === "" ? NaN : Number(f[k])])) }), () => setSaved(true));
    }}>
      <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="mb-4 font-display text-2xl font-semibold">Cuenta bancaria</legend>
        <Field label="Banco" name="bank" maxLength={80} defaultValue={initial.bank} error={errorFor("bank")} />
        <Field label="Número de cuenta" name="accountNumber" maxLength={40} defaultValue={initial.accountNumber} error={errorFor("accountNumber")} />
        <Field label="Titular" name="accountHolder" maxLength={120} defaultValue={initial.accountHolder} error={errorFor("accountHolder")} />
        <Field label="CI o NIT del titular" name="accountTaxId" maxLength={20} defaultValue={initial.accountTaxId} error={errorFor("accountTaxId")} />
        <div className="sm:col-span-2"><Field label="Indicaciones para quien paga (opcional)" name="instructions" error={errorFor("instructions")}>{(p) => <textarea {...p} rows={3} maxLength={500} className={area} defaultValue={initial.instructions} />}</Field></div>
      </fieldset>
      <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="mb-1 font-display text-2xl font-semibold">Reglas</legend><p className="text-soft sm:col-span-2">Se aplican a los pedidos nuevos. Cada pedido conserva la comisión con la que se creó.</p>
        {numbers.map(([k, label]) => <Field key={k} label={label} name={k} type="number" required defaultValue={initial[k]} error={errorFor(k)} />)}
        <div className="sm:col-span-2"><Check label="Vender cursos por separado" hint="Si lo desactivas, los cursos de pago solo se estudian con una suscripción. Lo ya comprado no cambia." checked={sellCourses} onChange={setSellCourses} /></div>
      </fieldset>
      {error && !error.field && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex items-center gap-4"><button className={buttonClass()} disabled={pending}>{pending ? "Guardando…" : "Guardar ajustes"}</button>{saved && <span role="status" className="text-soft">Ajustes guardados.</span>}</div>
    </form>
  );
}

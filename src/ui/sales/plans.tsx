import { money } from "@/modules/format";
import { ButtonLink } from "../kit";
import { period } from "./status";

type Plan = { id: string; name: string; description: string; months: number; price: number; currency: string };
export function Plans({ plans, action }: { plans: Plan[]; action: string }) {
  const monthly = plans.find((p) => p.months === 1);
  return (
    <ul className="border-t-2 border-ink">{plans.map((p) => {
      const saving = monthly && p.months > 1 ? Math.round((1 - p.price / (monthly.price * p.months)) * 100) : 0;
      return (
        <li key={p.id} className="grid items-center gap-x-10 gap-y-4 border-b border-line py-7 md:grid-cols-[minmax(0,1fr)_auto_12rem]">
          <div><h3 className="text-2xl">{p.name}</h3>{p.description && <p className="mt-1 max-w-prose text-soft">{p.description}</p>}</div>
          <p className="num md:text-right"><span className="font-display text-4xl font-bold">{money(p.price, p.currency)}</span> <span className="text-soft">{period(p.months)}</span>{saving > 0 && <span className="block text-action">Ahorras {saving} % frente al mensual</span>}</p>
          <ButtonLink href={`/pagar?plan=${p.id}`} aria-label={`${action}: ${p.name}`}>{action}</ButtonLink>
        </li>
      );
    })}</ul>
  );
}

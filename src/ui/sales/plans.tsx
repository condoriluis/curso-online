import { money } from "@/modules/format";
import { ButtonLink } from "../kit";
import { period } from "./status";

type Plan = { id: string; name: string; description: string; months: number; price: number; currency: string };
export function Plans({ plans, action }: { plans: Plan[]; action: string }) {
  const monthly = plans.find((p) => p.months === 1);
  const best = plans.reduce((a, p) => (p.price / p.months < a.price / a.months ? p : a), plans[0]!);
  return (
    <ul className="grid gap-4 md:grid-flow-col md:auto-cols-fr">{plans.map((p) => {
      const saving = monthly && p.months > 1 ? Math.round((1 - p.price / (monthly.price * p.months)) * 100) : 0;
      const strong = p === best && saving > 0;
      return (
        <li key={p.id} data-tone="0" className={`flex flex-col rounded-md p-6 lg:p-8 ${strong ? "cover" : "border border-line bg-panel"}`}>
          <h3 className="text-2xl">{p.name}</h3>
          <p className="num mt-5"><span className="font-display text-5xl font-extrabold tracking-tight">{money(p.price, p.currency)}</span> <span className={strong ? "text-white/90" : "text-soft"}>{period(p.months)}</span></p>
          <p className={`mt-2 md:min-h-6 font-semibold ${strong ? "text-[#ffb81c]" : "text-action"}`}>{saving > 0 && `Ahorras ${saving} % frente al mensual`}</p>
          <p className={`mb-7 mt-2 ${strong ? "text-white/90" : "text-soft"}`}>{p.description}</p>
          <ButtonLink className="mt-auto w-full" kind={strong ? "spark" : "secondary"} href={`/pagar?plan=${p.id}`} aria-label={`${action}: ${p.name}`}>{action}</ButtonLink>
        </li>
      );
    })}</ul>
  );
}

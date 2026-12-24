import Link from "next/link";
import { Check, Circle } from "lucide-react";
import type { CourseReview } from "@/generated/prisma/client";
import type { Requirement } from "@/modules/authoring/rules";
import { dateTime, money } from "@/modules/format";
import { Tag } from "./kit";

export const Checklist = ({ items, base }: { items: Requirement[]; base: string }) => (
  <ul className="border-t border-line">{items.map((r) => (
    <li key={r.label} className="flex gap-3 border-b border-line py-3">
      {r.ok ? <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-action" /> : <Circle aria-hidden className="mt-0.5 size-5 shrink-0 text-progress" />}
      <span className="flex-1">{r.label}<span className="sr-only">{r.ok ? ": listo" : ": pendiente"}</span>{r.detail && <span className="block text-sm text-soft">{r.detail}</span>}</span>
      {!r.ok && <Link className="link shrink-0" href={base + r.tab}>Completar</Link>}
    </li>
  ))}</ul>
);

export function PendingChanges({ course: c }: { course: { title: string; price: number; currency: string; pendingTitle: string | null; pendingPrice: number | null } }) {
  const rows = [c.pendingTitle !== null && ["Título", c.title, c.pendingTitle], c.pendingPrice !== null && ["Precio", money(c.price, c.currency), money(c.pendingPrice, c.currency)]].filter((r): r is string[] => Boolean(r));
  return <dl className="num border-t border-line">{rows.map(([label, from, to]) => <div key={label} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[6rem_1fr]"><dt className="font-semibold">{label}</dt><dd><del className="text-soft">{from}</del><span className="block font-medium"><span className="sr-only">Nuevo: </span>{to}</span></dd></div>)}</dl>;
}

const status = { PENDING: "Pendiente", APPROVED: "Aprobada", RETURNED: "Devuelta", WITHDRAWN: "Retirada" };
export const ReviewHistory = ({ reviews }: { reviews: CourseReview[] }) => (
  <ul className="border-t border-line">{reviews.map((r) => (
    <li key={r.id} className="border-b border-line py-4"><p className="flex flex-wrap items-center gap-3"><Tag strong={r.status === "APPROVED"}>{status[r.status]}</Tag><span className="num text-sm text-soft">{r.isChange ? "Cambio de título o precio, " : ""}{dateTime(r.createdAt)}</span></p>{r.note && <p className="mt-2 whitespace-pre-line"><strong>Nota:</strong> {r.note}</p>}{r.comments && <p className="mt-2 whitespace-pre-line"><strong>Comentarios:</strong> {r.comments}</p>}</li>
  ))}</ul>
);

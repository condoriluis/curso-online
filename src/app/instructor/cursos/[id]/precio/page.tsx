import { notFound } from "next/navigation";
import { editorCourse } from "@/modules/authoring/page";
import { money } from "@/modules/format";
import { PriceForm } from "@/ui/editor/forms";

export const metadata = { title: "Precio" };

export default async function PricePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { course: c, manage, locked, live } = await editorCourse(id);
  if (!manage) notFound();
  const price = c.pendingPrice ?? c.price;
  return <><h2 className="mb-5 text-2xl">Precio</h2>{locked ? <p className="num text-xl">{money(c.price, c.currency)}</p> : <PriceForm course={id} currency={c.currency} live={live} initial={{ price: price % 100 ? (price / 100).toFixed(2) : String(price / 100), inSubscription: c.inSubscription }} />}</>;
}

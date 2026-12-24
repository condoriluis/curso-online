import "server-only";
import { categoryTree } from "./queries";

export async function categoryOptions() {
  return (await categoryTree()).flatMap((c) => [{ id: c.id, label: c.name }, ...c.children.map((x) => ({ id: x.id, label: `${c.name}: ${x.name}` }))]);
}

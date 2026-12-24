import { requireInstructor } from "@/modules/auth/session";
import { categoryOptions } from "@/modules/catalog/options";
import { NewCourse } from "@/ui/editor/forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Crear curso" };

export default async function Page() {
  await requireInstructor();
  return <><PageTitle title="Crear curso" /><NewCourse categories={await categoryOptions()} /></>;
}

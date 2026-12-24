import { requireUser } from "@/modules/auth/session";
import { ProfileForm } from "@/ui/security-forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Mi cuenta" };

export default async function Account() {
  const user = await requireUser("/cuenta");
  return <><PageTitle title="Mi cuenta">Tu correo es {user.email}.</PageTitle><ProfileForm name={user.name} /></>;
}

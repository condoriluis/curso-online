import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { EmailNotices } from "@/ui/learn/buttons";
import { ProfileForm } from "@/ui/security-forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Mi cuenta" };

export default async function Account() {
  const user = await requireUser("/cuenta");
  const { emailNotices } = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { emailNotices: true } });
  return <><PageTitle title="Mi cuenta">Tu correo es {user.email}.</PageTitle><ProfileForm name={user.name} /><section className="mt-12 max-w-xl"><h2 className="mb-4 text-2xl">Avisos</h2><EmailNotices on={emailNotices} /></section></>;
}

import Link from "next/link";
import { requireInstructor } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { ProfileEditor } from "@/ui/editor/forms";
import { PageTitle } from "@/ui/kit";

export const metadata = { title: "Perfil público" };

export default async function Page() {
  const user = await requireInstructor();
  const p = await db.instructorProfile.findUniqueOrThrow({ where: { userId: user.id } });
  return <><PageTitle title="Perfil público">Así te conocen quienes miran tus cursos. <Link className="link" href={`/instructores/${p.slug}`}>Ver mi perfil</Link></PageTitle><ProfileEditor initial={{ headline: p.headline, bio: p.bio, website: p.website ?? "" }} /></>;
}

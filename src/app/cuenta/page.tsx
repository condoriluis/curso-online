import { requireUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { EmailNotices } from "@/ui/learn/buttons";
import { DeleteAccount } from "@/ui/delete-account";
import { ProfileForm } from "@/ui/security-forms";
import { buttonClass, PageTitle } from "@/ui/kit";

export const metadata = { title: "Mi cuenta" };

export default async function Account() {
  const user = await requireUser("/cuenta");
  const admin = user.role === "ADMIN";
  const { emailNotices } = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { emailNotices: true } });
  return <><PageTitle title="Mi cuenta">Tu correo es {user.email}.</PageTitle><ProfileForm name={user.name} /><section className="mt-12 max-w-xl"><h2 className="mb-4 text-2xl">Avisos</h2><EmailNotices on={emailNotices} /></section>
    <section className="mt-12 max-w-xl"><h2 className="mb-2 text-2xl">Tus datos</h2><p className="mb-4">Descarga un archivo con tu perfil, tus cursos, notas, preguntas, compras y certificados.</p><a className={buttonClass("secondary")} href="/api/mis-datos" download>Descargar mis datos</a></section>
    <section className="mt-12 max-w-xl"><h2 className="mb-2 text-2xl">Eliminar cuenta</h2>{admin ? <p>Tu cuenta administra el sitio. Para eliminarla, pide a otro administrador que te quite ese permiso.</p> : <DeleteAccount email={user.email} />}</section></>;
}

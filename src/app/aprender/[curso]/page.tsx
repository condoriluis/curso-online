import { redirect } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { studyCourse } from "@/modules/learning/queries";

/** Abre la clase por la que seguir. */
export default async function Resume({ params }: { params: Promise<{ curso: string }> }) {
  const { curso } = await params;
  const study = await studyCourse(curso, await requireUser(`/aprender/${curso}`));
  redirect(study?.resume ? `/aprender/${curso}/${study.resume.id}` : `/cursos/${curso}`);
}

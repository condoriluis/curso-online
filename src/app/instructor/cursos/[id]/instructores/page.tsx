import { editorCourse } from "@/modules/authoring/page";
import { CancelInvite, RemoveInstructor } from "@/ui/editor/course-buttons";
import { InviteForm } from "@/ui/editor/forms";
import { Tag } from "@/ui/kit";

export const metadata = { title: "Instructores" };

export default async function InstructorsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { course: c, user, manage, locked } = await editorCourse(id);
  return (
    <>
      <h2 className="text-2xl">Instructores</h2>
      <p className="mb-6 mt-1 text-soft">Un coinstructor edita el contenido. El precio, el reparto y el archivado son del titular.</p>
      <ul className="border-t border-line">{c.instructors.map((i) => (
        <li key={i.userId} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><span className="font-medium">{i.user.name} {i.isOwner && <Tag strong>Titular</Tag>}</span><span className="flex items-center gap-5"><span className="num font-display text-xl font-semibold">{i.sharePct} %</span>{!locked && !i.isOwner && (manage || i.userId === user.id) && <RemoveInstructor course={id} user={i.userId} self={i.userId === user.id} />}</span></li>
      ))}{c.invitations.map((i) => (
        <li key={i.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4"><span>{i.user.name} <Tag>Invitación pendiente</Tag></span><span className="flex items-center gap-5"><span className="num text-soft">{i.sharePct} %</span>{manage && <CancelInvite course={id} id={i.id} />}</span></li>
      ))}</ul>
      {manage && !locked && <section className="mt-12"><h3 className="mb-5 text-xl">Invitar</h3><InviteForm course={id} /></section>}
    </>
  );
}

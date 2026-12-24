import { editorCourse } from "@/modules/authoring/page";
import { requirements } from "@/modules/authoring/rules";
import { shape } from "@/modules/authoring/service";
import { Withdraw } from "@/ui/editor/course-buttons";
import { SubmitForm } from "@/ui/editor/forms";
import { Checklist, PendingChanges, ReviewHistory } from "@/ui/reviews";

export const metadata = { title: "Revisión" };

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { course: c, live, locked } = await editorCourse(id);
  const items = requirements(shape(c));
  const changes = c.pendingTitle !== null || c.pendingPrice !== null;
  return (
    <div className="space-y-12">
      {live ? (
        <section><h2 className="mb-3 text-2xl">Publicación</h2>
          {changes ? <><p className="mb-5">Estos cambios esperan aprobación. Mientras tanto, el sitio muestra los datos anteriores.</p><PendingChanges course={c} /><div className="mt-5"><Withdraw id={id} change /></div></> : <p>El curso está aprobado. Los textos y las clases se actualizan al guardar; un título o precio nuevo pasa por revisión.</p>}
        </section>
      ) : (
        <><section><h2 className="mb-5 text-2xl">Antes de enviar</h2><Checklist items={items} base={`/instructor/cursos/${id}`} /></section>
          {!locked && <section><h2 className="mb-5 text-2xl">Enviar a revisión</h2><SubmitForm course={id} ready={items.every((r) => r.ok)} /></section>}</>
      )}
      {c.reviews.length > 0 && <section><h2 className="mb-4 text-2xl">Historial</h2><ReviewHistory reviews={c.reviews} /></section>}
    </div>
  );
}

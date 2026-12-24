import { editorCourse } from "@/modules/authoring/page";
import { lessonProblem } from "@/modules/authoring/rules";
import { shape } from "@/modules/authoring/service";
import { Curriculum } from "@/ui/editor/curriculum";

export const metadata = { title: "Temario" };

export default async function CurriculumPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { course, locked, live } = await editorCourse(id);
  const shapes = shape(course).modules;
  const modules = course.modules.map((m, i) => ({ id: m.id, title: m.title, lessons: m.lessons.map((l, k) => ({ id: l.id, title: l.title, type: l.type, durationSec: l.durationSec, isPreview: l.isPreview, isVisible: l.isVisible, problem: lessonProblem(shapes[i]!.lessons[k]!) })) }));
  return (
    <>
      <h2 className="text-2xl">Temario</h2>
      <p className="mb-7 mt-1 text-soft">{live ? "Las clases nuevas empiezan ocultas. Muéstralas cuando estén completas." : "Ordena arrastrando o con las flechas. El orden se guarda solo."}</p>
      <Curriculum course={id} modules={modules} locked={locked} />
    </>
  );
}

import { editorCourse } from "@/modules/authoring/page";
import { categoryOptions } from "@/modules/catalog/options";
import { DeleteCourse, RemoveAsset } from "@/ui/editor/course-buttons";
import { DetailsForm } from "@/ui/editor/forms";
import { Uploader } from "@/ui/editor/uploader";
import { Paragraphs } from "@/ui/kit";

export default async function DetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { course: c, locked, live, manage } = await editorCourse(id);
  return (
    <div className="space-y-14">
      <section><h2 className="mb-5 text-2xl">Datos del curso</h2>
        {locked ? <dl className="space-y-4"><div><dt className="font-semibold">Subtítulo</dt><dd>{c.subtitle}</dd></div><div><dt className="font-semibold">Descripción</dt><dd><Paragraphs text={c.description} /></dd></div></dl>
          : <DetailsForm course={id} live={live} categories={await categoryOptions()} initial={{ title: c.pendingTitle ?? c.title, subtitle: c.subtitle, description: c.description, categoryId: c.categoryId, level: c.level, demoUrl: c.demoUrl ?? "", outcomes: c.outcomes.join("\n"), requirements: c.requirements.join("\n") }} />}
      </section>
      <section><h2 className="text-2xl">Portada</h2><p className="mb-5 mt-1 text-soft">Es opcional: sin imagen, la portada muestra tu temario.</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado: el optimizador no lleva la sesión */}
        {c.cover && <div className="mb-4 flex flex-wrap items-end gap-4"><img src={`/api/archivos/${c.cover.id}`} alt="Portada actual" className="aspect-[16/10] w-72 rounded-md object-cover" />{!locked && <RemoveAsset course={id} id={c.cover.id} name="la portada" />}</div>}
        {!locked && <Uploader course={id} slot="cover" label={c.cover ? "Cambiar portada" : "Subir portada"} hint="JPG, PNG o WebP. Se recorta a 1280 × 800." />}
      </section>
      <section><h2 className="text-2xl">Video de presentación</h2><p className="mb-5 mt-1 text-soft">Opcional. Cualquiera puede verlo en la ficha del curso.</p>
        {c.trailer && <div className="mb-4 space-y-3"><video controls preload="metadata" src={`/api/archivos/${c.trailer.id}`} className="aspect-video w-full rounded-md bg-black" />{!locked && <RemoveAsset course={id} id={c.trailer.id} name={c.trailer.name} />}</div>}
        {!locked && <Uploader course={id} slot="trailer" label={c.trailer ? "Cambiar video" : "Subir video"} hint="MP4 con H.264, o WebM." />}
      </section>
      {manage && !locked && !c.publishedAt && <section className="border-t border-line pt-6"><h2 className="mb-4 text-2xl">Eliminar</h2><DeleteCourse id={id} title={c.title} /></section>}
    </div>
  );
}

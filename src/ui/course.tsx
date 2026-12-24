import Link from "next/link";
import { Star } from "lucide-react";
import type { CourseCardData } from "@/modules/catalog/queries";
import { levels } from "@/modules/catalog/filters";
import { decimal, duration, money, plural } from "@/modules/format";

export const tone = (c: { position: number; parent: { position: number } | null }) => (c.parent ?? c).position % 4;

export function Stars({ avg, count }: { avg: number; count: number }) {
  if (!count) return <span className="text-soft">Sin reseñas aún</span>;
  return (
    <span className="num inline-flex items-center gap-1">
      <Star aria-hidden className="size-4 fill-progress text-progress" />
      <span><span className="sr-only">Valoración: </span>{decimal(avg)} <span className="text-soft">({plural(count, "reseña", "reseñas")})</span></span>
    </span>
  );
}

/** La portada es el propio temario: muestra lo que hay dentro en lugar de una foto genérica. */
export function CourseCard({ course, heading: H = "h3" }: { course: CourseCardData; heading?: "h2" | "h3" }) {
  return (
    <article className="group relative flex flex-col">
      {course.coverId ? (
        // eslint-disable-next-line @next/next/no-img-element -- ya se entrega en WebP de 1280 px desde almacenamiento privado
        <img src={`/api/archivos/${course.coverId}`} alt="" loading="lazy" className="aspect-[16/10] w-full rounded-md object-cover" />
      ) : <div aria-hidden className="cover flex aspect-[16/10] flex-col justify-end overflow-hidden rounded-md p-5" data-tone={tone(course.category)}>
        <ol className="num font-display text-[1.05rem] font-medium leading-tight">
          {course.modules.map((m, i) => (
            <li key={i} className="flex gap-4 border-t border-white/25 py-2">
              <span className="text-white/75">{String(i + 1).padStart(2, "0")}</span>
              <span className="truncate">{m.title}</span>
            </li>
          ))}
        </ol>
      </div>}
      <div className="flex flex-1 flex-col pt-4">
        <H className="text-xl"><Link href={`/cursos/${course.slug}`} className="after:absolute after:inset-0 group-hover:text-action">{course.title}</Link></H>
        <p className="mt-1.5 text-soft">{course.subtitle}</p>
        <p className="mt-3 text-sm text-soft">{course.instructors.map((i) => i.user.name).join(" y ")}</p>
        <div className="mt-1 text-sm"><Stars avg={course.ratingAvg} count={course.ratingCount} /></div>
        <div className="num mt-4 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-sm">
          <span className="text-soft">{levels[course.level]}, {duration(course.durationSec)}</span>
          <span className="text-lg font-bold">{money(course.price, course.currency)}</span>
        </div>
      </div>
    </article>
  );
}

import Link from "next/link";
import { Star } from "lucide-react";
import type { CourseCardData } from "@/modules/catalog/queries";
import { levels } from "@/modules/catalog/filters";
import { Weave } from "./weave";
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

/** Sin foto propia, la portada es el tejido del curso. */
export function CourseCover({ course, className = "" }: { course: Pick<CourseCardData, "slug" | "coverId" | "category">; className?: string }) {
  if (course.coverId)
    // eslint-disable-next-line @next/next/no-img-element -- ya se entrega en WebP de 1280 px desde almacenamiento privado
    return <img src={`/api/archivos/${course.coverId}`} alt="" loading="lazy" className={`object-cover ${className}`} />;
  return <div className={`cover overflow-hidden ${className}`} data-tone={tone(course.category)}><Weave seed={course.slug} tone={tone(course.category)} className="size-full" /></div>;
}

export function CourseCard({ course, heading: H = "h3" }: { course: CourseCardData; heading?: "h2" | "h3" }) {
  return (
    <article className="group relative flex flex-col">
      <CourseCover course={course} className="aspect-[16/10] w-full rounded-md" />
      <div className="flex flex-1 flex-col pt-4">
        <H className="text-xl"><Link href={`/cursos/${course.slug}`} className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{course.title}</Link></H>
        <p className="mt-1.5 text-soft">{course.subtitle}</p>
        <p className="mt-3 text-sm">Con {course.instructors.map((i) => i.user.name).join(" y ")}</p>
        <div className="num mt-auto flex items-end justify-between gap-3 pt-4 text-sm">
          <div className="space-y-0.5"><Stars avg={course.ratingAvg} count={course.ratingCount} /><p className="text-soft">{levels[course.level]}, {duration(course.durationSec)}</p></div>
          <span className="shrink-0 font-display text-xl font-bold">{money(course.price, course.currency)}</span>
        </div>
      </div>
    </article>
  );
}

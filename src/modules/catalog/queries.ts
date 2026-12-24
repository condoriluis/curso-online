import "server-only";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/modules/db";
import { canViewCourse, type Actor } from "@/modules/auth/policy";
import { canEdit } from "@/modules/authoring/service";
import { normalize, type Filters } from "./filters";

export const PAGE_SIZE = 9;

const cardSelect = {
  id: true, slug: true, title: true, subtitle: true, coverId: true, level: true, price: true, currency: true,
  durationSec: true, lessonCount: true, ratingAvg: true, ratingCount: true,
  category: { select: { name: true, slug: true, position: true, parent: { select: { position: true } } } },
  instructors: { select: { user: { select: { name: true } } }, orderBy: { isOwner: "desc" } },
  modules: { where: { lessons: { some: { isVisible: true } } }, select: { title: true }, orderBy: { position: "asc" }, take: 4 },
} satisfies Prisma.CourseSelect;

export type CourseCardData = Prisma.CourseGetPayload<{ select: typeof cardSelect }>;

function where(f: Filters): Prisma.CourseWhereInput {
  const and: Prisma.CourseWhereInput[] = [{ status: "PUBLISHED" }];
  // "%" y "_" son comodines de LIKE; quien busca espera texto literal.
  for (const term of normalize(f.q ?? "").split(" ").filter(Boolean))
    and.push({ searchText: { contains: term.replace(/[\\%_]/g, "\\$&") } });
  if (f.categoria) and.push({ category: { OR: [{ slug: f.categoria }, { parent: { slug: f.categoria } }] } });
  if (f.nivel) and.push({ level: f.nivel });
  if (f.precio) and.push({ price: { gratis: { equals: 0 }, "hasta-150": { gt: 0, lte: 15000 }, "150-350": { gt: 15000, lte: 35000 }, "mas-350": { gt: 35000 } }[f.precio] });
  if (f.duracion) and.push({ durationSec: { corta: { lt: 10800 }, media: { gte: 10800, lte: 28800 }, larga: { gt: 28800 } }[f.duracion] });
  if (f.valoracion) and.push({ ratingAvg: { gte: Number(f.valoracion) } });
  return { AND: and };
}

const order = {
  recientes: [{ publishedAt: "desc" }],
  valorados: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
  "precio-menor": [{ price: "asc" }],
  "precio-mayor": [{ price: "desc" }],
} satisfies Record<Filters["orden"], Prisma.CourseOrderByWithRelationInput[]>;

export async function searchCourses(f: Filters) {
  const filter = where(f);
  const total = await db.course.count({ where: filter });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(f.pagina, pages);
  const courses = await db.course.findMany({
    where: filter,
    select: cardSelect,
    orderBy: [...order[f.orden], { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return { courses, total, pages, page };
}

export const categoryTree = cache(async () => {
  const published = { courses: { where: { status: "PUBLISHED" as const } } };
  const rows = await db.category.findMany({
    where: { parentId: null },
    orderBy: { position: "asc" },
    include: { _count: { select: published }, children: { orderBy: { position: "asc" }, include: { _count: { select: published } } } },
  });
  return rows.map((c) => ({ ...c, total: c._count.courses + c.children.reduce((n, x) => n + x._count.courses, 0) }));
});

export async function homeData() {
  const [featured, instructors, reviews] = await Promise.all([
    db.course.findMany({ where: { status: "PUBLISHED", featured: true }, select: cardSelect, orderBy: [{ publishedAt: "desc" }, { id: "asc" }], take: 4 }),
    db.instructorProfile.findMany({ where: { status: "ACTIVE", user: { status: "ACTIVE", courses: { some: { course: { status: "PUBLISHED" } } } } }, include: { user: { select: { name: true, _count: { select: { courses: { where: { course: { status: "PUBLISHED" } } } } } } } }, orderBy: { createdAt: "asc" }, take: 3 }),
    db.rating.findMany({ where: { status: "VISIBLE", stars: { gte: 4 }, course: { status: "PUBLISHED" } }, include: { user: { select: { name: true } }, course: { select: { title: true, slug: true } } }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  return { featured, instructors, reviews };
}

const findCourse = cache((slug: string) =>
  db.course.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      instructors: { orderBy: { isOwner: "desc" }, include: { user: { select: { id: true, name: true, instructor: true } } } },
      modules: { where: { lessons: { some: { isVisible: true } } }, orderBy: { position: "asc" }, include: { lessons: { where: { isVisible: true }, orderBy: { position: "asc" }, select: { id: true, title: true, type: true, durationSec: true, isPreview: true } } } },
      ratings: { where: { status: "VISIBLE" }, orderBy: { createdAt: "desc" }, take: 6, include: { user: { select: { name: true } } } },
    },
  }),
);

const ref = (c: { status: string; instructors: { userId: string }[] }) => ({ status: c.status, instructorIds: c.instructors.map((i) => i.userId) });

export async function getCourse(slug: string, actor: Actor | null) {
  const course = await findCourse(slug);
  return course && canViewCourse(actor, ref(course)) ? course : null;
}

/** Al público, solo muestras visibles. Quien edita o revisa el curso ve todas las clases. */
export async function getLesson(slug: string, lessonId: string, actor: Actor | null) {
  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, module: { course: { slug } } },
    include: {
      module: { include: { course: { include: { instructors: { select: { userId: true, isOwner: true } } } } } },
      resources: { orderBy: { createdAt: "asc" }, include: { asset: { select: { id: true, name: true, size: true } } } },
      quiz: { include: { questions: { orderBy: { position: "asc" }, include: { options: { orderBy: { position: "asc" } } } } } },
    },
  });
  if (!lesson) return null;
  const editor = canEdit(actor, lesson.module.course);
  const open = lesson.isPreview && lesson.isVisible && canViewCourse(actor, ref(lesson.module.course));
  return editor || open ? { ...lesson, editor } : null;
}

export const getInstructor = cache((slug: string) =>
  db.instructorProfile.findFirst({
    where: { slug, status: "ACTIVE", user: { status: "ACTIVE" } },
    include: { user: { select: { name: true, courses: { where: { course: { status: "PUBLISHED" } }, select: { course: { select: cardSelect } } } } } },
  }),
);

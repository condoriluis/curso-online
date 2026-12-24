import type { MetadataRoute } from "next";
import { env } from "@/env";
import { ON_SALE } from "@/modules/catalog/on-sale";
import { db } from "@/modules/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env().APP_URL;
  const [courses, categories, instructors, pages] = await Promise.all([
    db.course.findMany({ where: ON_SALE, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ select: { slug: true } }),
    db.instructorProfile.findMany({ where: { status: "ACTIVE", user: { status: "ACTIVE" } }, select: { slug: true, updatedAt: true } }),
    db.page.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
  ]);
  return [
    ...["", "/cursos", "/ensenar", "/certificados", "/planes"].map((p) => ({ url: base + p })),
    ...categories.map((c) => ({ url: `${base}/categorias/${c.slug}` })),
    ...courses.map((c) => ({ url: `${base}/cursos/${c.slug}`, lastModified: c.updatedAt })),
    ...pages.map((p) => ({ url: `${base}/${p.slug}`, lastModified: p.updatedAt })),
    ...instructors.map((i) => ({ url: `${base}/instructores/${i.slug}`, lastModified: i.updatedAt })),
  ];
}

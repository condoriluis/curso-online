import { canViewAsset } from "@/modules/auth/policy";
import { currentUser } from "@/modules/auth/session";
import { db } from "@/modules/db";
import { serve } from "@/modules/storage/files";

const lesson = { select: { isPreview: true, isVisible: true } };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const asset = await db.asset.findUnique({
    where: { id },
    include: { course: { select: { status: true, instructors: { select: { userId: true } } } }, coverOf: { select: { id: true } }, trailerOf: { select: { id: true } }, videoOf: lesson, captionsOf: lesson, resource: { select: { lesson } } },
  });
  const user = await currentUser();
  const enrollment = asset && user ? await db.enrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: asset.courseId } }, select: { status: true } }) : null;
  const allowed = asset && canViewAsset(user, {
    enrollment: enrollment?.status ?? null,
    course: { status: asset.course.status, instructorIds: asset.course.instructors.map((i) => i.userId) },
    isCover: Boolean(asset.coverOf), isTrailer: Boolean(asset.trailerOf), lesson: asset.videoOf ?? asset.captionsOf ?? asset.resource?.lesson ?? null,
  });
  // La misma respuesta para "no existe" y "no puedes verlo": no revela qué archivos hay.
  if (!allowed) return new Response("No encontrado", { status: 404 });
  const attachment = asset.kind === "FILE" && !asset.captionsOf;
  return serve(id, request, {
    "Content-Type": asset.mime,
    "Content-Disposition": `${attachment ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(asset.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": asset.coverOf && asset.course.status === "PUBLISHED" ? "public, max-age=86400" : "private, no-store",
  });
}

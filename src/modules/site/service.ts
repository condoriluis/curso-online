import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { z } from "zod";
import { audit } from "@/modules/audit";
import { canUseAdmin, type Actor } from "@/modules/auth/policy";
import { RuleError } from "@/modules/authoring/service";
import type { pageForm } from "./pages";
import { getSite, siteSettings, type Site } from "./settings";

const requireAdmin = (a: Actor) => { if (!canUseAdmin(a)) throw new RuleError("No tienes permiso para esto."); };

async function save(tx: Prisma.TransactionClient, admin: Actor, change: Partial<Site>) {
  await tx.setting.createMany({ data: { key: "site", value: {} }, skipDuplicates: true });
  await tx.$queryRaw`SELECT 1 FROM "Setting" WHERE "key" = 'site' FOR UPDATE`;
  const before = await getSite(tx);
  const changed = (Object.keys(change) as (keyof Site)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(change[k]));
  if (!changed.length) return;
  await tx.setting.update({ where: { key: "site" }, data: { value: siteSettings.parse({ ...before, ...change }) } });
  await audit(tx, { actorId: admin.id, action: "settings.site", targetType: "Setting", targetId: "site", detail: { name: "Contenido", fields: changed } });
}
export async function updateSite(db: PrismaClient, admin: Actor, change: Partial<Omit<Site, "logoId">>) {
  requireAdmin(admin);
  await db.$transaction((tx) => save(tx, admin, change));
}
export async function setLogo(db: PrismaClient, admin: Actor, file: { id: string; mime: string; size: number; hash: string } | null) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    if (file) await tx.upload.create({ data: { ...file, ownerId: admin.id, kind: "LOGO" } });
    await save(tx, admin, { logoId: file?.id ?? null });
  });
}

export async function savePage(db: PrismaClient, admin: Actor, input: z.output<typeof pageForm>, isNew: boolean) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const { slug, ...data } = input;
    const found = await tx.page.findUnique({ where: { slug } });
    if (isNew && found) throw new RuleError("Ya existe una página con esa dirección.", "slug");
    await tx.page.upsert({ where: { slug }, create: input, update: data });
    await audit(tx, { actorId: admin.id, action: "page.save", targetType: "Page", targetId: slug, detail: { name: data.title, published: data.published } });
  });
}
export async function deletePage(db: PrismaClient, admin: Actor, slug: string) {
  requireAdmin(admin);
  await db.$transaction(async (tx) => {
    const page = await tx.page.findUnique({ where: { slug } });
    if (!page) throw new RuleError("Esa página ya no existe.");
    await tx.page.delete({ where: { slug } });
    await audit(tx, { actorId: admin.id, action: "page.delete", targetType: "Page", targetId: slug, detail: { name: page.title } });
  });
}

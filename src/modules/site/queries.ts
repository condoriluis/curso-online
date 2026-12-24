import "server-only";
import { cache } from "react";
import { db } from "@/modules/db";
import { getSite } from "./settings";

export const site = cache(() => getSite(db));
export const publicPages = cache(() => db.page.findMany({ where: { published: true }, orderBy: { title: "asc" }, select: { slug: true, title: true, updatedAt: true } }));

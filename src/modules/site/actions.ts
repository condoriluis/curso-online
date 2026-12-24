"use server";
import { z } from "zod";
import { db } from "@/modules/db";
import { run } from "@/modules/run";
import { pageForm } from "./pages";
import * as service from "./service";
import { brandForm, contactForm, homeForm } from "./settings";

export const saveBrand = async (input: unknown) => run(brandForm, input, (u, x) => service.updateSite(db, u, x));
export const saveContact = async (input: unknown) => run(contactForm, input, (u, x) => service.updateSite(db, u, x));
export const saveHome = async (input: unknown) => run(homeForm, input, (u, x) => service.updateSite(db, u, x));
export const removeLogo = async () => run(z.null(), null, (u) => service.setLogo(db, u, null));
export const savePage = async (input: unknown, isNew: boolean) => run(pageForm, input, async (u, x) => { await service.savePage(db, u, x, Boolean(isNew)); return x.slug; });
export const deletePage = async (slug: string) => run(z.string().max(60), slug, (u, s) => service.deletePage(db, u, s));

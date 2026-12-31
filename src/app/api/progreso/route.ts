import { z } from "zod";
import { env } from "@/env";
import { currentUser } from "@/modules/auth/session";
import { RuleError } from "@/modules/authoring/service";
import { db } from "@/modules/db";
import { MAX_PING } from "@/modules/learning/rules";
import { recordWatch } from "@/modules/learning/service";

const schema = z.object({ lessonId: z.string().regex(/^[\w-]{1,64}$/), position: z.number().int().min(0).max(100_000).nullable(), seconds: z.number().int().min(0).max(MAX_PING) });

/** Es una ruta y no una acción para poder enviarla también al cerrar la página. */
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(env().APP_URL).origin) return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  try {
    await recordWatch(db, user, input.data);
    return new Response(null, { status: 204 });
  } catch (e) {
    if (e instanceof RuleError) return new Response(null, { status: 403 });
    throw e;
  }
}

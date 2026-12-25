import "server-only";
import { cache } from "react";
import { db } from "@/modules/db";
import { pendingWork } from "./pending";

/** Una sola consulta por visita, aunque la usen el menú y la página. */
export const pendingNow = cache(() => pendingWork(db));

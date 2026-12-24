import { dateTime } from "@/modules/format";
import type { ThreadView } from "./questions";

type Row = { id: string; userId: string; title: string; body: string; resolved: boolean; status: string; createdAt: Date; user: { name: string }; replies: { id: string; userId: string; body: string; isInstructor: boolean; status: string; createdAt: Date; user: { name: string } }[] };

export const threadView = (t: Row, viewer: string): ThreadView => ({
  id: t.id, title: t.title, body: t.body, author: t.user.name, date: dateTime(t.createdAt), mine: t.userId === viewer, resolved: t.resolved, hidden: t.status === "HIDDEN",
  replies: t.replies.map((r) => ({ id: r.id, body: r.body, author: r.user.name, date: dateTime(r.createdAt), mine: r.userId === viewer, isInstructor: r.isInstructor, hidden: r.status === "HIDDEN" })),
});

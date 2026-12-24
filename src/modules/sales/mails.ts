import { env } from "@/env";
import { sendMails } from "@/modules/notices";
import type { Post } from "./service";

export const deliver = (posts: Post[]) => sendMails(posts.map(({ href, ...p }) => ({ ...p, url: env().APP_URL + href })));

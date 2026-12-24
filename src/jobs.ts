/** Tareas periódicas. Ejecuta "npm run jobs" cada hora con cron; repetirlas no duplica nada. */
import "dotenv/config";
import { db } from "./modules/db";
import { dailyDigest } from "./modules/admin/pending";
import { splitSubscriptions } from "./modules/earnings/service";
import { cleanUp } from "./modules/admin/cleanup";
import { deliver } from "./modules/sales/mails";
import { expireOrders, remindSubscribers } from "./modules/sales/service";

try {
  const { count } = await expireOrders(db);
  const posts = await remindSubscribers(db);
  await deliver(posts);
  const months = await splitSubscriptions(db);
  const digest = await dailyDigest(db);
  await deliver(digest);
  await cleanUp(db);
  console.log(`Pedidos vencidos: ${count}. Avisos de suscripción: ${posts.length}. Meses de suscripción repartidos: ${months}. Resúmenes diarios: ${digest.length}.`);
} finally {
  await db.$disconnect();
}

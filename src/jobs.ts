/** Tareas periódicas. Ejecuta "npm run jobs" cada hora con cron; repetirlas no duplica nada. */
import "dotenv/config";
import { db } from "./modules/db";
import { deliver } from "./modules/sales/mails";
import { expireOrders, remindSubscribers } from "./modules/sales/service";

try {
  const { count } = await expireOrders(db);
  const posts = await remindSubscribers(db);
  await deliver(posts);
  console.log(`Pedidos vencidos: ${count}. Avisos de suscripción: ${posts.length}.`);
} finally {
  await db.$disconnect();
}

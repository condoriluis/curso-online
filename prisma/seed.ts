import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { newCode } from "../src/modules/learning/rules";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient, type Level } from "../src/generated/prisma/client";
import { starters } from "../src/modules/site/pages";
import { splitSubscriptions } from "../src/modules/earnings/service";
import { addToCart, confirmGateway, createOrder, quote } from "../src/modules/sales/service";
import { normalize, slugify } from "../src/modules/catalog/filters";

if (process.env.NODE_ENV === "production") throw new Error("Los datos de ejemplo no se cargan en producción.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const PASSWORD = "curso-demo-2026";
const password = await hashPassword(PASSWORD);

async function person(name: string, email: string, role: "USER" | "ADMIN" = "USER") {
  const user = await db.user.create({ data: { name, email, role, emailVerified: true } });
  await db.account.create({ data: { userId: user.id, accountId: user.id, providerId: "credential", password } });
  return user;
}

type Seed = {
  title: string; subtitle: string; category: string; level: Level; price: number; by: string[]; featured?: boolean; status?: "DRAFT" | "IN_REVIEW";
  about: string; outcomes: string[]; requirements: string[]; modules: [string, string[]][]; preview: string; minutes: number; ratings: [number, string][];
};

const categories: [string, string, string[]][] = [
  ["Desarrollo web", "Sitios y aplicaciones, del primer archivo a la publicación.", ["Interfaces", "Servidores y APIs"]],
  ["Datos", "Preguntas claras, consultas correctas y gráficos honestos.", ["Análisis", "Bases de datos"]],
  ["Diseño", "Criterio visual y productos que se entienden.", ["Producto digital"]],
  ["Negocio", "Vender, cobrar y organizar un trabajo propio.", ["Trabajo independiente"]],
];

const courses: Seed[] = [
  { title: "Publica tu primera web desde cero", subtitle: "HTML, CSS y un sitio real en línea al terminar la última clase.", category: "Interfaces", level: "BEGINNER", price: 0, by: ["marina"], featured: true, minutes: 9,
    about: "Partimos de una carpeta vacía y terminamos con una página personal publicada.\n\nCada clase agrega una pieza que puedes ver en el navegador. No hace falta instalar nada complicado.",
    outcomes: ["Escribir HTML con estructura clara", "Dar estilo con CSS sin copiar plantillas", "Adaptar la página al teléfono", "Publicarla con dirección propia"], requirements: ["Una computadora con navegador"],
    modules: [["El documento", ["Tu primera página", "Títulos, texto y enlaces", "Imágenes que cargan rápido"]], ["El estilo", ["Cómo decide CSS", "Espacios y proporción", "Color con contraste"]], ["El teléfono", ["Diseñar desde lo angosto", "Rejillas flexibles"]], ["La publicación", ["Subir el sitio", "Conectar un dominio"]]],
    preview: "Una página web es un archivo de texto que el navegador sabe leer.\n\nCrea un archivo llamado `index.html`, escribe un título y ábrelo con doble clic:\n\n```html index.html\n<h1>Mi primera página</h1>\n<p>La escribí en un archivo de texto y ya la puede leer cualquier navegador, aunque la línea sea larga.</p>\n```\n\nEso que ves ya es una página: todo lo demás se construye encima.",
    ratings: [[5, "Publiqué mi página el mismo fin de semana. Las clases van al punto."], [4, "Muy claro. Me habría gustado un ejemplo más de rejillas."]] },
  { title: "Interfaces con React y TypeScript", subtitle: "Construye un tablero de tareas con estados, formularios y pruebas.", category: "Interfaces", level: "INTERMEDIATE", price: 29000, by: ["marina", "tomas"], featured: true, minutes: 14,
    about: "Un solo proyecto, de principio a fin: un tablero de tareas que podrías usar en tu equipo.\n\nVemos por qué una interfaz se vuelve difícil de cambiar y qué decisiones lo evitan.",
    outcomes: ["Dividir una pantalla en componentes", "Tipar datos y eventos", "Manejar carga, error y vacío", "Probar lo que hace la persona"], requirements: ["JavaScript básico", "Haber hecho alguna página con HTML y CSS"],
    modules: [["Pensar en componentes", ["El tablero en papel", "Primer componente", "Props con tipos"]], ["Estado", ["Qué guardar y qué calcular", "Mover una tarea", "Deshacer"]], ["Datos", ["Pedir información", "Cargando, vacío y error", "Guardar sin perder nada"]], ["Pruebas", ["Probar como usuario", "Accesibilidad del tablero"]], ["Entrega", ["Medir rendimiento", "Publicar"]]],
    preview: "Antes de escribir código, dibuja el tablero.\n\nEncierra en un recuadro cada parte que se repite. Cada recuadro es un buen candidato a componente; lo que cambia dentro de él serán sus datos.",
    ratings: [[5, "Por fin entendí qué va en el estado y qué no."], [5, "El módulo de errores vale el curso entero."], [4, "Exigente, pero cada paso se explica."]] },
  { title: "APIs seguras con Node.js", subtitle: "Diseña, protege y documenta un servicio de reservas.", category: "Servidores y APIs", level: "ADVANCED", price: 42000, by: ["tomas"], featured: true, minutes: 16,
    about: "Construimos el servicio de reservas de un espacio de trabajo compartido, donde dos personas pueden querer la misma sala a la misma hora.\n\nEse conflicto nos obliga a tratar en serio permisos, transacciones y errores.",
    outcomes: ["Modelar recursos y respuestas", "Validar todo lo que entra", "Resolver reservas simultáneas", "Registrar y vigilar errores"], requirements: ["JavaScript con soltura", "SQL básico"],
    modules: [["El contrato", ["Recursos y verbos", "Errores que ayudan"]], ["La entrada", ["Validar datos", "Límites de uso"]], ["La identidad", ["Sesiones", "Permisos por recurso", "Pruebas de acceso denegado"]], ["La concurrencia", ["Dos reservas a la vez", "Transacciones"]], ["La operación", ["Registros útiles", "Copias y restauración"]]],
    preview: "Un buen error dice qué pasó, qué campo lo causó y qué puede hacer quien lo recibe.\n\nCompara “Solicitud inválida” con “La hora de fin debe ser posterior a la de inicio”. El segundo evita un mensaje a soporte.",
    ratings: [[5, "El caso de las reservas simultáneas es oro puro."], [5, "Lo apliqué en mi trabajo a la semana."]] },
  { title: "SQL para responder preguntas", subtitle: "De la duda a la consulta, con los datos de una librería.", category: "Bases de datos", level: "BEGINNER", price: 14000, by: ["ines"], featured: true, minutes: 10,
    about: "Trabajamos con la base de una librería ficticia: ventas, autores y devoluciones.\n\nCada clase empieza con una pregunta del negocio y termina con una consulta que la responde.",
    outcomes: ["Leer un modelo de datos", "Combinar tablas sin duplicar filas", "Agrupar y comparar períodos", "Comprobar que el resultado es correcto"], requirements: ["Ninguno"],
    modules: [["Mirar los datos", ["Filas, columnas y claves", "Filtrar", "Ordenar"]], ["Combinar", ["Unir dos tablas", "Cuando faltan datos"]], ["Resumir", ["Contar y sumar", "Por mes y por autor"]], ["Comprobar", ["Totales que no cuadran", "Tu informe final"]]],
    preview: "Antes de consultar, escribe la pregunta en una frase.\n\n“¿Qué autores vendieron más en marzo?” ya te dice qué filtrar (marzo), qué agrupar (autores) y qué ordenar (ventas).",
    ratings: [[5, "Empecé sin saber nada y hoy hago mis propios reportes."], [4, "Buenos ejercicios."]] },
  { title: "Análisis de datos con Python", subtitle: "Limpia, explora y explica un año de viajes en bicicleta.", category: "Análisis", level: "INTERMEDIATE", price: 33000, by: ["ines"], minutes: 15,
    about: "Los datos reales llegan incompletos, repetidos y con fechas imposibles. Aquí aprendes a ordenarlos sin inventar nada.\n\nEl resultado es un informe que otra persona puede reproducir.",
    outcomes: ["Limpiar datos con criterio", "Detectar valores extraños", "Elegir el gráfico adecuado", "Escribir conclusiones prudentes"], requirements: ["Python básico"],
    modules: [["Recibir", ["Leer archivos difíciles", "Tipos y fechas"]], ["Limpiar", ["Duplicados", "Lo que falta"]], ["Explorar", ["Distribuciones", "Comparar grupos", "Temporadas"]], ["Explicar", ["Gráficos que se leen", "El informe"]]],
    preview: "Un dato vacío puede significar cosas distintas: no ocurrió, no se midió o se perdió.\n\nAntes de rellenarlo, averigua cuál es. Reemplazar todo por cero cambia tus promedios.",
    ratings: [[5, "Me quitó varios malos hábitos."]] },
  { title: "Sistemas de diseño que se usan", subtitle: "Define color, tipografía y componentes para un producto real.", category: "Producto digital", level: "INTERMEDIATE", price: 36000, by: ["marina"], minutes: 12,
    about: "Un sistema de diseño fracasa cuando nadie lo consulta. Diseñamos uno pequeño, útil y fácil de mantener.\n\nIncluye cómo decidir qué queda fuera.",
    outcomes: ["Nombrar colores por su función", "Crear una escala tipográfica", "Documentar componentes", "Medir su adopción"], requirements: ["Conocer una herramienta de diseño"],
    modules: [["Inventario", ["Qué existe hoy", "Qué se repite"]], ["Fundamentos", ["Color por función", "Tipografía", "Espacio"]], ["Componentes", ["Botones y campos", "Estados"]], ["Adopción", ["Documentar poco y bien", "Cambios sin romper"]]],
    preview: "Nombrar un color “verde” no dice cuándo usarlo. Nombrarlo “acción” sí.\n\nCuando la marca cambie de verde a azul, el nombre seguirá siendo correcto.",
    ratings: [[4, "Práctico y sin relleno."], [5, "La parte de adopción no la había visto en ningún lado."]] },
  { title: "Cobra bien tu trabajo independiente", subtitle: "Propuestas, precios y contratos para tus primeros clientes.", category: "Trabajo independiente", level: "BEGINNER", price: 18000, by: ["tomas"], minutes: 8,
    about: "Cómo pasar de “¿cuánto cobras?” a una propuesta que la otra persona pueda aprobar.\n\nTrabajamos con tres proyectos de ejemplo de distinto tamaño.",
    outcomes: ["Calcular un precio que cubra tus costos", "Escribir una propuesta de una página", "Acordar cambios y plazos", "Cobrar a tiempo"], requirements: ["Ninguno"],
    modules: [["El precio", ["Tus costos reales", "Por hora o por proyecto"]], ["La propuesta", ["Una página basta", "Opciones"]], ["El acuerdo", ["Alcance y cambios", "Plazos de pago"]], ["El cierre", ["Entregar", "Pedir una recomendación"]]],
    preview: "Tu precio no empieza en lo que cobran otros, sino en lo que necesitas para trabajar un mes.\n\nSuma gastos, impuestos y descanso. Divide por las horas que de verdad puedes facturar, que son menos de las que imaginas.",
    ratings: [[5, "Subí mis precios con argumentos."]] },
  { title: "Accesibilidad web en la práctica", subtitle: "Revisa y corrige una tienda para que cualquiera pueda comprar.", category: "Interfaces", level: "INTERMEDIATE", price: 22000, by: ["marina"], minutes: 11,
    about: "Tomamos una tienda con problemas reales y la corregimos paso a paso, con teclado y lector de pantalla.",
    outcomes: ["Probar un sitio solo con teclado", "Escribir etiquetas útiles", "Corregir formularios", "Priorizar arreglos"], requirements: ["HTML y CSS"],
    modules: [["Escuchar", ["Usar un lector de pantalla", "Recorrer con teclado"]], ["Corregir", ["Estructura", "Formularios", "Ventanas"]], ["Mantener", ["Revisiones", "Lista de control"]]],
    preview: "Suelta el ratón e intenta comprar algo usando solo Tab, Intro y las flechas.\n\nEl primer punto donde te pierdas es el primer arreglo.",
    ratings: [] },
  { title: "Automatiza tareas con scripts", subtitle: "Un curso todavía en preparación.", category: "Servidores y APIs", level: "BEGINNER", price: 12000, by: ["tomas"], status: "IN_REVIEW", minutes: 8,
    about: "Pequeños programas que ahorran horas de trabajo repetido, escritos paso a paso y pensados para que puedas adaptarlos.", outcomes: ["Renombrar archivos en lote", "Programar una tarea diaria"], requirements: [], modules: [["Primeros pasos", ["Tu primer script"]]], preview: "Empieza por la tarea que más repites.", ratings: [] },
];

/** Inscripciones, avance, un cuestionario, un certificado y preguntas para recorrer el área de estudio. */
async function study(teachers: Record<string, { id: string; name: string }>, students: { id: string; name: string }[]) {
  const [lucia, diego] = students as [{ id: string; name: string }, { id: string; name: string }];
  for (const r of await db.rating.findMany()) await db.enrollment.create({ data: { userId: r.userId, courseId: r.courseId, source: "MANUAL", createdAt: new Date(r.createdAt.getTime() - 20 * 86400_000), lastActivityAt: r.createdAt } });

  const load = (slug: string) => db.course.findUniqueOrThrow({ where: { slug }, include: { modules: { orderBy: { position: "asc" }, include: { lessons: { orderBy: { position: "asc" } } } } } });
  const web = await load("publica-tu-primera-web-desde-cero");
  const last = web.modules.at(-1)!;
  const q = (text: string, explanation: string, options: [string, boolean][]) => ({ text, explanation, options: { create: options.map(([t, isCorrect], position) => ({ text: t, isCorrect, position })) } });
  await db.lesson.create({ data: {
    moduleId: last.id, type: "QUIZ", title: "Comprueba lo que aprendiste", position: last.lessons.length, durationSec: 300, content: "Repasa tus apuntes antes de empezar.",
    quiz: { create: { passPct: 60, maxAttempts: 3, questions: { create: [
      { position: 0, ...q("¿Qué etiqueta indica el título principal de una página?", "Hay un solo h1 por página, y resume de qué trata.", [["h1", true], ["title", false], ["strong", false]]) },
      { position: 1, ...q("¿Qué hace que un sitio se adapte a un teléfono?", "El diseño fluido y las consultas de medios trabajan juntos.", [["Medidas fluidas", true], ["Consultas de medios", true], ["Usar solo imágenes", false]]) },
      { position: 2, ...q("¿Para qué sirve el texto alternativo de una imagen?", "Lo leen los lectores de pantalla y aparece si la imagen no carga.", [["Para describirla a quien no la ve", true], ["Para cambiar su tamaño", false]]) },
    ] } } },
  } });
  await db.course.update({ where: { id: web.id }, data: { lessonCount: { increment: 1 }, durationSec: { increment: 300 } } });

  const flat = web.modules.flatMap((m) => m.lessons);
  await db.lessonProgress.createMany({ data: flat.slice(0, 4).map((l) => ({ userId: lucia.id, lessonId: l.id, completedAt: new Date() })) });
  await db.enrollment.update({ where: { userId_courseId: { userId: lucia.id, courseId: web.id } }, data: { lastLessonId: flat[4]!.id, lastActivityAt: new Date() } });
  await db.note.create({ data: { userId: lucia.id, lessonId: flat[4]!.id, body: "Volver a leer esta parte antes de publicar." } });
  await db.thread.create({ data: { lessonId: flat[1]!.id, userId: diego.id, title: "¿Necesito comprar un dominio?", body: "Quiero publicar mi sitio de práctica y no sé si hace falta pagar.", answered: true, resolved: true, replies: { create: { userId: teachers.marina!.id, isInstructor: true, body: "No para practicar. Un servicio gratuito te da una dirección propia; el dominio puede esperar." } } } });
  await db.thread.create({ data: { lessonId: flat[4]!.id, userId: diego.id, title: "¿Qué hago si el estilo no cambia?", body: "Guardé el archivo y recargué, pero la página se ve igual." } });

  const sql = await load("sql-para-responder-preguntas");
  await db.lessonProgress.createMany({ data: sql.modules.flatMap((m) => m.lessons).map((l) => ({ userId: lucia.id, lessonId: l.id, completedAt: new Date() })) });
  await db.enrollment.upsert({ where: { userId_courseId: { userId: lucia.id, courseId: sql.id } }, create: { userId: lucia.id, courseId: sql.id, source: "MANUAL", completedAt: new Date() }, update: { completedAt: new Date() } });
  await db.certificate.create({ data: { code: newCode(), userId: lucia.id, courseId: sql.id, studentName: lucia.name, courseTitle: sql.title, instructors: teachers.ines!.name, durationSec: sql.durationSec } });
}

/** Planes, un cupón y datos de cobro ficticios, para poder recorrer una compra completa. */
async function sales(students: { id: string }[]) {
  await db.setting.create({ data: { key: "sales", value: { bank: "Banco de ejemplo", accountHolder: "Academia de Ejemplo", accountNumber: "000-000000", instructions: "Datos ficticios: cámbialos en Administrar, Cobros." } } });
  await db.plan.createMany({ data: [{ name: "Mensual", description: "Para probar o para un proyecto corto.", months: 1, price: 9900 }, { name: "Anual", description: "Para estudiar con calma durante todo el año.", months: 12, price: 89000 }] });
  await db.coupon.create({ data: { code: "BIENVENIDA", type: "PERCENT", value: 20 } });
  const course = await db.course.findUniqueOrThrow({ where: { slug: "accesibilidad-web-en-la-practica" }, include: { instructors: true } });
  await db.order.create({ data: {
    number: "P-EJEMPLO1", userId: students[2]!.id, subtotal: course.price, total: course.price, currency: "BOB", expiresAt: new Date(Date.now() + 2 * 86400_000),
    items: { create: { courseId: course.id, title: course.title, price: course.price, commissionPct: 30, shares: course.instructors.map((i) => ({ userId: i.userId, pct: i.sharePct })) } },
  } });
}

/** Medio año de ventas confirmadas y una suscripción estudiada, para que los reportes y saldos tengan qué mostrar. */
async function earnings() {
  const people = [await person("Rosa Aguilar", "rosa@example.com"), await person("Mateo Quiroga", "mateo@example.com")];
  const slugs = ["sql-para-responder-preguntas", "interfaces-con-react-y-typescript", "apis-seguras-con-node-js", "analisis-de-datos-con-python", "sistemas-de-diseno-que-se-usan", "cobra-bien-tu-trabajo-independiente"];
  const ago = (days: number) => new Date(Date.now() - days * 86400_000);
  let n = 0;
  async function pay(user: { id: string }, planId: string | null, now: Date) {
    const actor = { id: user.id, role: "USER" as const, status: "ACTIVE" as const, isInstructor: false }, want = { planId, code: "" };
    const { total } = await quote(db, actor, want, now);
    const { number } = await createOrder(db, actor, { ...want, expectedTotal: total, billingName: "", billingTaxId: "" }, now);
    await confirmGateway(db, { provider: "ejemplo", eventId: `ejemplo-${++n}`, number, amount: total, currency: "BOB", reference: `EJ-${n}` }, now);
  }
  const annual = await db.plan.findFirstOrThrow({ where: { months: 12 } });
  await pay(people[1]!, annual.id, ago(100));
  for (const [i, slug] of slugs.entries()) {
    const course = await db.course.findUniqueOrThrow({ where: { slug } });
    await addToCart(db, { id: people[0]!.id, role: "USER", status: "ACTIVE", isInstructor: false }, course.id);
    await pay(people[0]!, null, ago(165 - i * 32));
    if (i > 3) continue;
    await db.enrollment.create({ data: { userId: people[1]!.id, courseId: course.id, source: "SUBSCRIPTION", createdAt: ago(98) } });
    for (const d of [95, 60, 30]) await db.watchTime.create({ data: { userId: people[1]!.id, courseId: course.id, date: new Date(ago(d - i).toISOString().slice(0, 10)), seconds: 1200 + i * 700 } });
  }
  await splitSubscriptions(db);
  await db.notification.deleteMany();
}

async function main() {
  if (await db.user.count()) return console.log("La base ya tiene usuarios: no se cargaron datos de ejemplo.");
  await person("Admin de ejemplo", "admin@example.com", "ADMIN");
  const teachers = {
    marina: await person("Marina Solís", "marina@example.com"),
    tomas: await person("Tomás Arce", "tomas@example.com"),
    ines: await person("Inés Valverde", "ines@example.com"),
  } as Record<string, { id: string; name: string }>;
  const profiles: Record<string, [string, string]> = {
    marina: ["Diseño y desarrollo de interfaces", "Trabaja en el punto donde el diseño se vuelve código. Le interesan las interfaces sobrias, rápidas y que cualquiera pueda usar."],
    tomas: ["Servicios web y trabajo independiente", "Construye servicios que deben seguir funcionando de madrugada. Enseña también lo que aprendió tratando con clientes."],
    ines: ["Análisis de datos", "Ayuda a equipos pequeños a hacer mejores preguntas a sus datos. Prefiere una tabla clara a un gráfico llamativo."],
  };
  for (const [key, [headline, bio]] of Object.entries(profiles))
    await db.instructorProfile.create({ data: { userId: teachers[key]!.id, slug: slugify(teachers[key]!.name), headline, bio } });

  const students = [await person("Lucía Ferro", "lucia@example.com"), await person("Diego Paz", "diego@example.com"), await person("Camila Rey", "camila@example.com")];
  await db.instructorApplication.create({ data: { userId: students[2]!.id, topic: "Fotografía de producto con teléfono", motivation: "Fotografío productos para tiendas pequeñas y quiero enseñar a hacerlo con pocos recursos.", sampleUrl: "https://example.com/muestra" } });

  const ids: Record<string, string> = {};
  for (const [i, [name, description, children]] of categories.entries()) {
    const parent = await db.category.create({ data: { name, slug: slugify(name), description, position: i } });
    ids[name] = parent.id;
    for (const [j, child] of children.entries())
      ids[child] = (await db.category.create({ data: { name: child, slug: slugify(child), position: j, parentId: parent.id } })).id;
  }

  for (const [n, c] of courses.entries()) {
    let index = 0;
    const modules = c.modules.map(([title, lessons], position) => ({
      title, position,
      lessons: { create: lessons.map((lesson, k) => {
        const first = index++ === 0;
        return { title: lesson, position: k, type: "TEXT" as const, isPreview: first, content: first ? c.preview : `Contenido de ejemplo de la clase “${lesson}”.\n\nReemplázalo desde el editor o cambia esta clase por un video.`, durationSec: (c.minutes + ((index * 7) % 9)) * 60 };
      }) },
    }));
    const all = modules.flatMap((m) => m.lessons.create);
    const parent = categories.find(([, , kids]) => kids.includes(c.category))![0];
    const { id } = await db.course.create({ data: {
      slug: slugify(c.title), title: c.title, subtitle: c.subtitle, description: c.about, level: c.level, outcomes: c.outcomes, requirements: c.requirements,
      price: c.price, status: c.status ?? "PUBLISHED", featured: c.featured ?? false, publishedAt: c.status ? null : new Date(Date.UTC(2026, 10, 30 - n * 3)),
      searchText: normalize([c.title, c.subtitle, c.category, parent, ...c.by.map((b) => teachers[b]!.name)].join(" ")),
      durationSec: all.reduce((s, l) => s + l.durationSec, 0), lessonCount: all.length,
      ratingCount: c.ratings.length, ratingAvg: c.ratings.length ? c.ratings.reduce((s, [r]) => s + r, 0) / c.ratings.length : 0,
      categoryId: ids[c.category]!,
      instructors: { create: c.by.map((b, i) => ({ userId: teachers[b]!.id, isOwner: i === 0, sharePct: 100 / c.by.length })) },
      modules: { create: modules },
      ratings: { create: c.ratings.map(([stars, comment], i) => ({ userId: students[i]!.id, stars, comment, createdAt: new Date(Date.UTC(2026, 11, 20 - n - i)) })) },
    } });
    if (c.status === "IN_REVIEW") await db.courseReview.create({ data: { courseId: id, submittedBy: teachers[c.by[0]!]!.id, note: "Es mi primera versión. Me interesa saber si el inicio se entiende." } });
  }
  await study(teachers, students);
  await sales(students);
  await earnings();
  await db.page.createMany({ data: Object.entries(starters).map(([slug, p]) => ({ slug, ...p, published: true })) });
  await db.setting.create({ data: { key: "site", value: { email: "hola@example.com", whatsapp: "59170000000", address: "La Paz, Bolivia" } } });
  console.log(`Datos de ejemplo listos. Contraseña de todas las cuentas: ${PASSWORD}\n  Administrador: admin@example.com\n  Instructora:   marina@example.com\n  Estudiante:    lucia@example.com`);
}

try { await main(); } finally { await db.$disconnect(); }

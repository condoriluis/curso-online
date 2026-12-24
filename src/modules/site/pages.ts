import { z } from "zod";

/** Direcciones que ya usa la aplicación. Una prueba comprueba que no falte ninguna. */
export const reserved = ["admin", "api", "aprender", "avisos", "carrito", "categorias", "certificados", "cuenta", "cursos", "ensenar", "ingresar", "instructor", "instructores", "pagar", "pedidos", "planes", "recuperar", "registro", "restablecer", "sin-permiso", "foro", "r", "recompensas"];

export const pageForm = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usa minúsculas, números y guiones.").max(60).refine((s) => !reserved.includes(s), "Esa dirección ya la usa el sitio."),
  title: z.string().trim().min(3, "Escribe el título.").max(80, "Usa como máximo 80 caracteres."),
  body: z.string().trim().min(10, "Escribe el contenido.").max(30_000, "Usa como máximo 30 000 caracteres."),
  published: z.boolean(),
});

const review = "Este texto es un punto de partida: adáptalo a tu actividad y hazlo revisar por un profesional legal antes de publicarlo.";
/** Borradores para no empezar de cero. No se publican solos. */
export const starters: Record<string, { title: string; body: string }> = {
  nosotros: { title: "Nosotros", body: "Somos una academia en línea en español. Reunimos a personas que practican lo que enseñan y les pedimos cursos con un proyecto terminado.\n\n## Cómo elegimos los cursos\n\nCada curso pasa por una revisión antes de publicarse. Comprobamos que el temario sea claro, que haya una clase de muestra y que el resultado se pueda enseñar.\n\n## Quieres dar un curso\n\nCuéntanos tu tema en [Enseñar](/ensenar)." },
  contacto: { title: "Contacto", body: "Escríbenos si tienes dudas sobre un curso, un pago o tu cuenta. Si es por un pedido, incluye su número para encontrarlo rápido." },
  terminos: { title: "Términos de uso", body: `${review}\n\n## Tu cuenta\n\nEs personal. Debes usar datos verdaderos y cuidar tu contraseña. Podemos suspender una cuenta que se comparta, se use para copiar contenido o moleste a otras personas.\n\n## Qué obtienes al comprar\n\n- Un curso comprado queda disponible en tu cuenta sin fecha de fin.\n- Una suscripción da acceso a los cursos incluidos mientras esté vigente.\n- El acceso empieza cuando confirmamos el pago.\n\n## Uso del contenido\n\nPuedes estudiar y aplicar lo aprendido en tu trabajo. No puedes copiar, revender ni publicar las clases o sus materiales.\n\n## Preguntas y reseñas\n\nEres responsable de lo que escribes. Ocultamos contenido ofensivo, publicitario o ajeno al curso.\n\n## Cambios\n\nSi cambiamos estos términos, lo indicaremos en esta página.` },
  privacidad: { title: "Privacidad", body: `${review}\n\n## Qué guardamos\n\n- Tu nombre, correo y contraseña cifrada.\n- Tus cursos, avance, notas, preguntas y certificados.\n- Tus pedidos, comprobantes y datos de factura.\n- La dirección IP y el navegador de tus sesiones, por seguridad.\n\n## Para qué lo usamos\n\nPara darte acceso, confirmar pagos, emitir certificados y avisarte de lo que pasa en tu cuenta. No vendemos tus datos.\n\n## Quién lo ve\n\nQuien enseña un curso ve el nombre y el avance de sus alumnos, no sus pagos. Un certificado muestra tu nombre a quien tenga el código.\n\n## Tus derechos\n\nPuedes pedir una copia, corregir o eliminar tus datos desde la página de [contacto](/contacto). Conservamos los registros de pago el tiempo que exija la ley.` },
  reembolsos: { title: "Reembolsos", body: `${review}\n\n## Cuándo puedes pedirlo\n\nEl plazo y el avance máximo se muestran antes de pagar. Cuentan desde que confirmamos el pago.\n\n## Cómo se pide\n\n1. Abre [Mis pedidos](/pedidos) y entra en el pedido.\n2. Elige Pedir reembolso y cuéntanos el motivo.\n3. Te respondemos por correo.\n\n## Qué pasa después\n\nDevolvemos el dinero a tu cuenta bancaria y se retira el acceso. Tu avance queda guardado por si vuelves.` },
};

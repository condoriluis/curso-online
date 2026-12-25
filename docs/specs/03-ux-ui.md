# 03 · UX/UI

## Dirección: "tejido"
Una identidad propia y boliviana en lugar de la plantilla habitual de academia online (degradados morados, tarjetas idénticas, ilustraciones de stock).

- **Elemento propio:** el *tejido*. Cada curso tiene un patrón de puntos inspirado en los aguayos y las fachadas de El Alto. Sale de la dirección del curso (`src/modules/catalog/weave.ts`): siempre es el mismo y no pesa como una foto. Aparece en tarjetas, portadas, certificado y pie. Una portada subida lo reemplaza.
- **Color:** fondo blanco, tinta casi negra y azul cobalto de marca con acento amarillo. Cada categoría principal tiene su color de portada y sus hilos: cobalto, verde, fucsia o terracota. El amarillo se reserva para la acción principal sobre fondos oscuros.
- **Tipografía:** Archivo ancha y pesada para títulos; Figtree para texto e interfaz. Alojadas localmente.
- **Logotipo:** la L de Lucho y el signo de la terminal, en puntos como el tejido (`public/icon.svg`, `public/logo.svg`). Se reemplaza desde el panel.
- **Forma:** bloques de color a todo el ancho en lo público; líneas finas y mucho blanco en los paneles. Radios pequeños; sombra solo en lo que flota sobre un tejido.
- **Imagen:** la portada real del curso si su instructor la sube. Nada de fotos de stock.
- **Movimiento:** breve y funcional; respeta la preferencia de movimiento reducido.
- **Temas:** claro y oscuro; el video y el temario de la sala de estudio son siempre oscuros; el texto de la clase sigue el tema elegido.

## Pantallas
Detalle en [07-pantallas](07-pantallas.md).

| Zona | Pantallas |
|---|---|
| Pública | Inicio, catálogo, ficha, planes, instructor, páginas, verificar certificado |
| Compra | Carrito, checkout, pago pendiente, confirmación |
| Estudiante | Mis cursos, suscripción, reproductor, quiz, certificados, pedidos, perfil |
| Instructor | Resumen, cursos, editor, alumnos, preguntas, ganancias |
| Admin | Resumen, planes y suscripciones, usuarios, solicitudes, revisión, categorías, pedidos, retiros, cupones, moderación, contenido, ajustes, auditoría |

## Reglas de interfaz
- Primero móvil: comprar y estudiar deben ser cómodos a 360 px.
- El menú de cada panel agrupa las secciones por tarea, con iconos y lo que espera respuesta; en móvil se despliega desde la sección actual.
- Los paneles priorizan tablas densas con búsqueda, filtros y acciones por fila; en móvil pasan a listas.
- Toda pantalla define sus estados: cargando, vacío con siguiente paso, error con reintento y sin permiso.
- El editor guarda automáticamente e indica cuándo guardó.
- Las clases admiten subtítulos, listas, negrita, enlaces y código. Cada bloque de código se copia con un botón y se desplaza dentro de su recuadro; `salida` lo muestra como resultado.
- Las acciones destructivas o de dinero piden confirmación y explican la consecuencia.
- Textos en español claro, con el mismo nombre para cada acción en todo el flujo.

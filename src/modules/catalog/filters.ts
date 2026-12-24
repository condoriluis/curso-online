import { z } from "zod";

export const levels = { BEGINNER: "Inicial", INTERMEDIATE: "Intermedio", ADVANCED: "Avanzado" } as const;
export const sorts = {
  recientes: "Más recientes",
  valorados: "Mejor valorados",
  "precio-menor": "Precio: menor a mayor",
  "precio-mayor": "Precio: mayor a menor",
} as const;
export const prices = {
  gratis: "Gratis",
  "hasta-150": "Hasta Bs 150",
  "150-350": "De Bs 150 a Bs 350",
  "mas-350": "Más de Bs 350",
} as const;
export const durations = { corta: "Menos de 3 horas", media: "De 3 a 8 horas", larga: "Más de 8 horas" } as const;

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
/** Un valor desconocido en la URL se ignora en lugar de romper la página. */
const choice = <T extends object>(o: T) => z.enum(keys(o)).optional().catch(undefined);

const schema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined).transform((v) => v || undefined),
  categoria: z.string().regex(/^[a-z0-9-]{1,80}$/).optional().catch(undefined),
  nivel: choice(levels),
  precio: choice(prices),
  duracion: choice(durations),
  valoracion: z.enum(["4", "4.5"]).optional().catch(undefined),
  orden: z.enum(keys(sorts)).default("recientes").catch("recientes"),
  pagina: z.coerce.number().int().min(1).max(500).default(1).catch(1),
});

export type Filters = z.infer<typeof schema>;
export type RawParams = Record<string, string | string[] | undefined>;

export const parseFilters = (raw: RawParams): Filters =>
  schema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));

/** URL canónica: omite los valores por defecto. */
export function catalogUrl(filters: Partial<Filters>, base = "/cursos") {
  const params = new URLSearchParams();
  for (const key of ["q", "categoria", "nivel", "precio", "duracion", "valoracion", "orden", "pagina"] as const) {
    const value = filters[key];
    if (value === undefined || value === "" || (key === "orden" && value === "recientes") || (key === "pagina" && value === 1)) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export const activeCount = (f: Filters) =>
  [f.categoria, f.nivel, f.precio, f.duracion, f.valoracion].filter(Boolean).length;

/** Permite encontrar "programación" escribiendo "programacion". */
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const slugify = (s: string) =>
  normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

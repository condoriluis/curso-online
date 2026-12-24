import { describe, expect, it } from "vitest";
import { catalogUrl, normalize, parseFilters, slugify } from "@/modules/catalog/filters";

describe("filtros del catálogo", () => {
  it("ignora valores desconocidos sin romperse", () => {
    expect(parseFilters({ nivel: "X", precio: "'; drop", pagina: "-3", orden: "otro", categoria: "../a" })).toMatchObject({ nivel: undefined, precio: undefined, categoria: undefined, pagina: 1, orden: "recientes" });
  });
  it("toma el primer valor si un parámetro se repite", () => expect(parseFilters({ q: ["uno", "dos"] }).q).toBe("uno"));
  it("ida y vuelta por la URL conserva los filtros", () => {
    const f = parseFilters({ q: "diseño web", nivel: "BEGINNER", valoracion: "4.5", pagina: "2", orden: "precio-menor" });
    expect(parseFilters(Object.fromEntries(new URL(catalogUrl(f), "http://x").searchParams))).toEqual(f);
  });
  it("omite los valores por defecto", () => expect(catalogUrl(parseFilters({}))).toBe("/cursos"));
  it("quita tildes para buscar y crear direcciones", () => {
    expect(normalize("  Programación  AVANZADA ")).toBe("programacion avanzada");
    expect(slugify("¿Diseño & código?")).toBe("diseno-codigo");
  });
});

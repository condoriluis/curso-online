import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THREADS, weave } from "@/modules/catalog/weave";
import { contrast } from "@/modules/site/color";

describe("tejido de cada curso", () => {
  it("es siempre el mismo para un curso y distinto entre cursos", () => {
    expect(weave("curso-de-sql")).toEqual(weave("curso-de-sql"));
    expect(new Set(Array.from({ length: 40 }, (_, i) => weave(`curso-${i}`).join())).size).toBeGreaterThan(38);
  });
  it("siempre dibuja algo, con cualquier dirección", () => {
    for (let i = 0; i < 200; i++) expect(weave(`x${i}`).filter(Boolean).length, `x${i}`).toBeGreaterThan(1);
    expect(weave("").join("")).not.toBe("");
  });
  it("sus fondos son los de las portadas y se lee texto blanco encima", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    THREADS.forEach(([ground], i) => {
      expect(css).toContain(`.cover[data-tone="${i}"] { background: ${ground}; }`);
      expect(contrast(ground, "#ffffff")).toBeGreaterThan(7);
    });
  });
});

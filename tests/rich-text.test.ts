import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RichText } from "@/ui/rich-text";

const html = (text: string) => renderToStaticMarkup(createElement(RichText, { text }));

describe("texto con formato", () => {
  it("conserva el código tal como se escribió", () => {
    const out = html("Antes\n\n```js app.js\n## no es título\n\n- **ni** lista\n  <b>\n```\n\nDespués");
    expect(out).toContain("## no es título\n\n- **ni** lista\n  &lt;b&gt;</code></pre>");
    expect(out).toContain(">app.js<");
    expect(out).toContain("<p>Después</p>");
    expect(out).not.toContain("<h2");
  });
  it("muestra la salida sin botón de copiar", () => {
    const out = html("```salida\n4\n```");
    expect(out).toContain("Resultado");
    expect(out).not.toContain("<button");
  });
  it("admite un bloque dentro de otro con más comillas", () => {
    expect(html("````md\n```js\n1\n```\n````")).toContain("```js\n1\n```</code>");
  });
  it("da formato al código en línea y nunca inserta HTML ni enlaces peligrosos", () => {
    expect(html("Usa `a ** b ** c`")).toContain(">a ** b ** c</code>");
    const out = html("<script>x</script> [a](javascript:alert) `<i>`");
    expect(out).not.toMatch(/<script|<i>|href/);
  });
});

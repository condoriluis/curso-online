/** Deriva todos los tonos de la marca de un solo color, con contraste suficiente para leer (WCAG AA). */
type Rgb = [number, number, number];
export const DEFAULT_COLOR = "#0f5a43";
const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Rgb;
const luminance = (c: Rgb) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(parse(a)), luminance(parse(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Acerca el color a blanco o negro hasta que se lea sobre todos los fondos. */
function readable(color: Rgb, toward: Rgb, backgrounds: string[], min: number) {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = hex(mix(color, toward, t));
    if (backgrounds.every((b) => contrast(c, b) >= min)) return c;
  }
  return hex(toward);
}
const white: Rgb = [255, 255, 255], black: Rgb = [0, 0, 0];

/** Los tonos elegidos a mano en globals.css para el color original. */
const original = {
  light: { action: DEFAULT_COLOR, "action-strong": "#0a4433", "on-action": "#ffffff", tint: "#e2ede7" },
  dark: { action: "#74cfa9", "action-strong": "#93dfbf", "on-action": "#0a1f17", tint: "#1d3229" },
};

export function palette(color: string) {
  if (color === DEFAULT_COLOR) return original;
  const base = parse(color);
  const tint = hex(mix(parse("#f4f6f4"), base, 0.1)), light = readable(base, black, ["#ffffff", "#f4f6f4", tint], 5);
  const darkTint = hex(mix(parse("#18211d"), base, 0.25)), dark = readable(base, white, ["#101714", "#18211d", darkTint], 6);
  return {
    light: { action: light, "action-strong": hex(mix(parse(light), black, 0.25)), "on-action": "#ffffff", tint },
    dark: { action: dark, "action-strong": hex(mix(parse(dark), white, 0.25)), "on-action": hex(mix(parse(dark), black, 0.88)), tint: darkTint },
  };
}

/** Hoja de estilo que reemplaza el color de la marca, o null si es el original. */
export function brandCss(color: string) {
  if (color === DEFAULT_COLOR || !/^#[0-9a-f]{6}$/.test(color)) return null;
  const { light, dark } = palette(color);
  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--c-${k}:${v}`).join(";");
  return `html:root{${vars(light)}}@media(prefers-color-scheme:dark){html:root:not([data-theme="light"]){${vars(dark)}}}html:root[data-theme="light"]{${vars(light)}}html:root[data-theme="dark"]{${vars(dark)}}html .sala{${vars(dark)}}html .cover[data-tone="0"]{background:${light.action}}`;
}

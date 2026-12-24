/**
 * El tejido de cada curso: un patrón de puntos inspirado en los aguayos y las fachadas de El Alto.
 * Sale de la dirección del curso, así que cada uno tiene el suyo y siempre es el mismo.
 */
export type Threads = readonly [ground: string, ...string[]];
/** Un juego de hilos por categoría principal. El primero es el fondo y va siempre con texto blanco. */
export const THREADS: readonly Threads[] = [
  ["#0b4a3a", "#ffb81c", "#d8336b", "#7fd1ae", "#fff4de"],
  ["#1b2d6b", "#ff7d33", "#6ec4ea", "#ffc83a", "#fff4de"],
  ["#8a1c4c", "#ff9340", "#1aa79a", "#ffb4c6", "#fff4de"],
  ["#74300f", "#ffc02e", "#23a99c", "#f0668a", "#fff4de"],
];

function numbers(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return (max: number) => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^ (h >>> 16)) >>> 0) % max;
  };
}

/** Por color, el trazo de todos sus puntos. */
export function weave(seed: string, cols = 32, rows = 20): string[] {
  const pick = numbers(seed);
  for (let i = 0; i < 4; i++) pick(9);
  // Franjas de color sin dos iguales seguidas.
  const bands: number[] = [];
  while (bands.length < 40) {
    const color = pick(5), width = 1 + pick(3);
    if (color !== bands.at(-1)) bands.push(...Array<number>(color ? width : width + 1).fill(color));
  }
  const at = (i: number) => bands[Math.abs(Math.floor(i)) % 40]!;
  const cx = (cols - 1) / 2, cy = (rows - 1) / 2, size = 8 + 2 * pick(2);
  const wave = (v: number, period: number) => Math.abs((((v % period) + period) % period) - period / 2);
  const first = pick(5), step = 1 + pick(4), cross = 10 + 2 * pick(4);
  const motifs: ((x: number, y: number) => number)[] = [
    // Rombos que crecen desde el centro.
    (x, y) => at(Math.abs(x - cx) / 1.5 + Math.abs(y - cy)),
    // Chacanas en fila.
    (x, y) => { const s = Math.floor(wave(x - cx, cross) / 2) + Math.floor(wave(y - cy, cross) / 2); return (first + step * [0, 1, 0, 2, 3, 4, 4, 1, 1][s]!) % 5; },
    // Cerros en zigzag.
    (x, y) => at(y + wave(x - cx, size * 1.5)),
    // Franjas lisas y franjas con figuras, como un aguayo.
    (x, y) => { const row = Math.abs(y - cy); const figure = Math.floor(row / 3) % 2 === 0; const c = at(row / 3 * 5); if (!figure) return at(row * 1.5 + 9); return wave(x - cx, 6) + (row % 3) < 2.2 ? (c === 4 ? 1 : 4) : c; },
    // Ventanas redondas de una fachada.
    (x, y) => at(Math.hypot(wave(x - cx, size + 2), wave(y - cy, size + 2)) * 1.15 + 3),
  ];
  const motif = motifs[pick(motifs.length)]!;
  const paths = ["", "", "", "", ""];
  for (let y = 0; y < rows; y++) for (let x = 0, end; x < cols; x = end) {
    const color = motif(x, y);
    for (end = x + 1; end < cols && motif(end, y) === color; end++);
    if (color) paths[color] += `M${x} ${y}h${end - x}v1h${x - end}z`;
  }
  // Un patrón casi liso no distingue a nadie: se teje otro.
  return paths.filter(Boolean).length > 1 ? paths : weave(`${seed}+`, cols, rows);
}

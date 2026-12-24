export const money = (cents: number, currency: string) =>
  cents === 0
    ? "Gratis"
    : `${currency === "BOB" ? "Bs " : currency === "USD" ? "US$" : `${currency} `}${new Intl.NumberFormat("es", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100)}`;

export function duration(sec: number) {
  if (sec > 0 && sec < 60) return `${sec} s`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  const rest = min % 60;
  return rest ? `${Math.floor(min / 60)} h ${rest} min` : `${min / 60} h`;
}

/** Toda la plataforma muestra la hora de Bolivia, igual en el servidor y en el navegador. */
const timeZone = "America/La_Paz";
export const date = (d: Date) =>
  new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone }).format(d);
export const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", timeZone }).format(d);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const decimal = (n: number) => n.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function fileSize(bytes: bigint | number) {
  const mb = Number(bytes) / 1024 ** 2;
  return mb >= 1024 ? `${decimal(mb / 1024)} GB` : mb >= 1 ? `${decimal(mb)} MB` : `${Math.max(1, Math.round(Number(bytes) / 1024))} KB`;
}

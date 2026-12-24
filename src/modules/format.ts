export const money = (cents: number, currency: string) =>
  cents === 0
    ? "Gratis"
    : `${currency === "USD" ? "US$" : `${currency} `}${new Intl.NumberFormat("es", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100)}`;

export function duration(sec: number) {
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  const rest = min % 60;
  return rest ? `${Math.floor(min / 60)} h ${rest} min` : `${min / 60} h`;
}

export const date = (d: Date) =>
  new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" }).format(d);
export const dateTime = (d: Date) =>
  `${new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(d)} UTC`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const decimal = (n: number) => n.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

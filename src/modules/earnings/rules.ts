/** Reglas de reparto sin acceso a datos. Los montos van en centavos. */

/** Parte que toca al mes `index` de un pago por varios meses. La suma de los meses es exacta. */
export const monthShare = (total: number, months: number, index: number) => Math.floor((total * (index + 1)) / months) - Math.floor((total * index) / months);

/** Reparte un monto en proporción a los pesos, sin perder ni inventar centavos. */
export function divide(total: number, weights: number[]) {
  let left = total, pending = weights.reduce((s, w) => s + w, 0);
  return weights.map((w) => {
    const part = pending ? Math.round((left * w) / pending) : 0;
    left -= part;
    pending -= w;
    return part;
  });
}

type Sums = { matured: number; pending: number; requested: number };
/** Lo pedido queda reservado hasta que se pague o se rechace. */
export const balance = ({ matured, pending, requested }: Sums) => ({ available: matured - requested, pending, requested, total: matured + pending });

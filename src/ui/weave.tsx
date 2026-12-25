import type { ReactNode } from "react";
import { THREADS, weave } from "@/modules/catalog/weave";

/** Tejido decorativo. El fondo lo pone `.cover`, para que siga el color de la marca. */
export function Weave({ seed, tone, cols, rows, className = "" }: { seed: string; tone: number; cols?: number; rows?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${cols ?? 32} ${rows ?? 20}`} preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" className={`weave block ${className}`}>
      {weave(seed, cols, rows).map((d, i) => d && <path key={i} d={d} fill={THREADS[tone]![i]} />)}
    </svg>
  );
}

/** Franja que cierra las portadas y abre el pie. */
export const Strip = ({ seed, tone, className = "h-6" }: { seed: string; tone: number; className?: string }) => <Weave seed={seed} tone={tone} cols={160} rows={5} className={`w-full ${className}`} />;

/** Portada de página: texto sobre el color de la categoría y, a la derecha, su tejido. */
export function Cover({ tone, seed, children, tall = false }: { tone: number; seed: string; children: ReactNode; tall?: boolean }) {
  return (
    <header className="cover relative" data-tone={tone}>
      <Weave seed={seed} tone={tone} cols={30} rows={24} className="absolute inset-y-0 right-0 hidden h-full w-[36%] lg:block" />
      <div className="wrap"><div className={`relative lg:w-[60%] lg:pr-6 ${tall ? "py-12 lg:pb-24 lg:pt-20" : "py-10 lg:py-14"}`}>{children}</div></div>
      <Strip seed={seed} tone={tone} className="h-5 lg:hidden" />
    </header>
  );
}

/** Marco de las pantallas de acceso: el formulario y, en pantallas anchas, un tejido al costado. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid lg:-mb-24 lg:min-h-[44rem] lg:grid-cols-[1.1fr_1fr]">
      <div className="mx-auto w-full max-w-lg px-[clamp(1.125rem,4vw,2.5rem)] py-12 lg:py-20">{children}</div>
      <div aria-hidden className="cover relative hidden overflow-hidden lg:block" data-tone="1"><Weave seed="cuenta" tone={1} cols={24} rows={32} className="absolute inset-0 size-full" /></div>
    </div>
  );
}

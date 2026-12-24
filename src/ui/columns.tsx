/** Columnas de una sola serie. La tabla que la acompaña tiene los mismos datos; por eso el gráfico no se lee en voz alta. */
export function Columns({ title, data, format }: { title: string; data: { label: string; value: number }[]; format: (v: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  if (!max) return null;
  const unit = 10 ** Math.floor(Math.log10(max)), top = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((n) => n * unit).find((n) => n >= max)!;
  const every = Math.ceil(data.length / 12);
  return (
    <figure aria-hidden>
      <figcaption className="mb-4 font-semibold">{title}</figcaption>
      <div className="num grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-xs text-soft">
        <div className="flex h-52 flex-col justify-between text-right">{[1, 0.5, 0].map((f) => <span key={f} className="-my-2">{format(top * f)}</span>)}</div>
        <div className="relative h-52">
          {[0, 50].map((t) => <span key={t} className="absolute inset-x-0 border-t border-line" style={{ top: `${t}%` }} />)}
          <div className="absolute inset-0 flex border-b border-field">{data.map((d, i) => (
            <div key={d.label} className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-px hover:bg-tint">
              <span className="block w-full max-w-6 rounded-t-[4px] bg-action" style={{ height: `${(d.value / top) * 100}%` }} />
              <span className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md border border-line bg-panel px-2.5 py-1.5 text-sm text-ink group-hover:block ${i < data.length / 3 ? "left-0" : i > (data.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"}`}><strong className="block">{format(d.value)}</strong>{d.label}</span>
            </div>
          ))}</div>
        </div>
        <span />
        <div className="mt-2 flex">{data.map((d, i) => <span key={d.label} className="relative h-4 min-w-0 flex-1">{i % every === 0 && <span className={`absolute whitespace-nowrap ${data.length > 6 ? "max-sm:hidden" : ""} left-1/2 -translate-x-1/2`}>{d.label}</span>}</span>)}</div>
        <span className="col-start-2 flex justify-between sm:hidden">{data.length > 6 && <><span>{data[0]!.label}</span><span>{data.at(-1)!.label}</span></>}</span>
      </div>
    </figure>
  );
}

"use client";
import Form from "next/form";
import Link from "next/link";
import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { activeCount, catalogUrl, durations, levels, prices, sorts, type Filters } from "@/modules/catalog/filters";
import { buttonClass, inputClass } from "./kit";

type Props = { filters: Filters; categories: { slug: string; name: string; children: { slug: string; name: string }[] }[] };

export function FilterBar({ filters, categories }: Props) {
  const [open, setOpen] = useState(false);
  const count = activeCount(filters);
  const select = (name: keyof Filters, label: string, any: string | null, options: [string, string][]) => (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-semibold">{label}</label>
      <select id={name} name={name} defaultValue={filters[name] ?? ""} className={inputClass}>
        {any && <option value="">{any}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
  return (
    // La clave reinicia los campos cuando la dirección cambia por un enlace.
    <Form key={catalogUrl(filters)} action="/cursos" role="search" className="border-y border-line py-5">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="q" className="sr-only">Buscar cursos</label>
        <input id="q" name="q" type="search" maxLength={80} defaultValue={filters.q} placeholder="Tema, curso o instructor" className={`${inputClass} min-w-0 flex-1`} />
        <button className={buttonClass()}><Search aria-hidden className="size-5" /><span className="max-sm:sr-only">Buscar</span></button>
        <button type="button" className={`${buttonClass("secondary")} max-sm:w-full lg:hidden`} aria-expanded={open} aria-controls="filtros" onClick={() => setOpen(!open)}>
          <SlidersHorizontal aria-hidden className="size-5" />Filtros{count > 0 && ` (${count})`}
        </button>
      </div>
      <div id="filtros" className={`${open ? "grid" : "hidden"} mt-4 gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-6`}>
        {select("categoria", "Categoría", "Todas", categories.flatMap((c) => [[c.slug, c.name] as [string, string], ...c.children.map((x) => [x.slug, `${c.name}: ${x.name}`] as [string, string])]))}
        {select("nivel", "Nivel", "Todos", Object.entries(levels))}
        {select("precio", "Precio", "Todos", Object.entries(prices))}
        {select("duracion", "Duración", "Todas", Object.entries(durations))}
        {select("valoracion", "Valoración", "Todas", [["4", "4 o más"], ["4.5", "4,5 o más"]])}
        {select("orden", "Ordenar por", null, Object.entries(sorts))}
      </div>
      <div className={`${open || count ? "flex" : "hidden lg:flex"} mt-4 items-center gap-5`}>
        <button className={buttonClass("secondary", true)}>Aplicar filtros</button>
        {count > 0 && <Link className="link text-sm" href={catalogUrl({ q: filters.q, orden: filters.orden })}>Quitar filtros</Link>}
      </div>
    </Form>
  );
}

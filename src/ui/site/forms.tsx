"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Result } from "@/modules/run";
import * as a from "@/modules/site/actions";
import { palette } from "@/modules/site/color";
import { networks, type Site } from "@/modules/site/settings";
import { RunButton, useAction } from "../editor/action";
import { Check } from "../editor/forms";
import { buttonClass, Field, inputClass, Notice } from "../kit";
import { fileClass, useFile } from "../upload";

const area = `${inputClass} py-3`;
function Saved({ label, save, children }: { label: string; save: (f: FormData) => Promise<Result>; children: (errorFor: (f: string) => string | undefined) => ReactNode }) {
  const { pending, error, errorFor, act } = useAction();
  const [saved, setSaved] = useState(false);
  return (
    <form className="max-w-2xl space-y-5" onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); act(() => save(f), () => setSaved(true)); }}>
      {children(errorFor)}
      {error && <Notice ok={false}>{error.message}</Notice>}
      <div className="flex items-center gap-4"><button className={buttonClass("primary", true)} disabled={pending}>{pending ? "Guardando…" : label}</button>{saved && <span role="status" className="text-soft">Guardado.</span>}</div>
    </form>
  );
}

export function BrandForm({ site }: { site: Site }) {
  const [color, setColor] = useState(site.color);
  const tones = palette(/^#[0-9a-f]{6}$/.test(color) ? color : site.color);
  return (
    <Saved label="Guardar marca" save={(f) => a.saveBrand(Object.fromEntries(f))}>{(errorFor) => <>
      <Field label="Nombre de la academia" name="name" required maxLength={40} defaultValue={site.name} error={errorFor("name")} hint="Aparece en el sitio, los correos y los certificados nuevos." />
      <Field label="Descripción para buscadores" name="description" maxLength={160} defaultValue={site.description} error={errorFor("description")} />
      <Field label="Color" name="color" error={errorFor("color")} hint="Se ajusta solo para que el texto se lea en claro y en oscuro.">{(p) => (
        <div className="flex flex-wrap items-center gap-4"><input {...p} type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-12 w-20 rounded-md border border-field bg-panel p-1" />
          {(["light", "dark"] as const).map((k) => <span key={k} aria-hidden className="flex items-center gap-3 rounded-md border border-line px-4 py-3" style={{ background: k === "light" ? "#f4f6f4" : "#0e111a" }}><span className="rounded-md px-3 py-1.5 text-sm font-semibold" style={{ background: tones[k].action, color: tones[k]["on-action"] }}>Botón</span><span className="text-sm underline" style={{ color: tones[k].action }}>Enlace</span></span>)}</div>
      )}</Field>
    </>}</Saved>
  );
}
export function LogoForm({ logo }: { logo: string | null }) {
  const f = useFile(() => "/api/marca");
  return (
    <form className="max-w-2xl space-y-4" onSubmit={f.submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa del archivo servido por la aplicación */}
      {logo && <img src={`/api/marca?v=${logo}`} alt="Logo actual" className="max-h-24 rounded-md border border-line bg-panel p-3" />}
      <Field label={logo ? "Reemplazar logo" : "Logo"} name="file" error={f.error} hint="JPG, PNG o WebP. Se muestra junto al nombre y como icono de la pestaña; un símbolo cuadrado funciona mejor.">{(p) => <input {...p} type="file" required accept="image/jpeg,image/png,image/webp" className={fileClass} />}</Field>
      <div className="flex gap-3"><button className={buttonClass("primary", true)} disabled={f.busy}>{f.busy ? "Subiendo…" : "Subir logo"}</button>{logo && <RunButton kind="danger" label="Quitar logo" run={a.removeLogo} />}</div>
    </form>
  );
}
export function ContactForm({ site }: { site: Site }) {
  return (
    <Saved label="Guardar contacto" save={(f) => a.saveContact(Object.fromEntries(f))}>{(errorFor) => <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Correo" name="email" type="email" defaultValue={site.email} error={errorFor("email")} />
      <Field label="WhatsApp" name="whatsapp" inputMode="tel" placeholder="591 70000000" defaultValue={site.whatsapp} error={errorFor("whatsapp")} hint="Con el código del país." />
      <div className="sm:col-span-2"><Field label="Dirección" name="address" maxLength={200} defaultValue={site.address} error={errorFor("address")} /></div>
      {Object.entries(networks).map(([k, label]) => <Field key={k} label={label} name={k} type="url" placeholder="https://" defaultValue={site[k as keyof typeof networks]} error={errorFor(k)} />)}
    </div>}</Saved>
  );
}
export function HomeForm({ site }: { site: Site }) {
  const [faqs, setFaqs] = useState(() => site.faqs.map((f, id) => ({ ...f, id })));
  const [next, setNext] = useState(site.faqs.length);
  const move = (i: number, by: number) => setFaqs((l) => { const c = [...l]; [c[i], c[i + by]] = [c[i + by]!, c[i]!]; return c; });
  const set = (id: number, change: Partial<{ q: string; a: string }>) => setFaqs((l) => l.map((f) => (f.id === id ? { ...f, ...change } : f)));
  return (
    <Saved label="Guardar inicio" save={(f) => a.saveHome({ heroTitle: f.get("heroTitle"), heroText: f.get("heroText"), faqs: faqs.map(({ q, a }) => ({ q, a })) })}>{(errorFor) => <>
      <Field label="Título principal" name="heroTitle" required maxLength={80} defaultValue={site.heroTitle} error={errorFor("heroTitle")} />
      <Field label="Texto principal" name="heroText" error={errorFor("heroText")}>{(p) => <textarea {...p} rows={2} maxLength={240} className={area} defaultValue={site.heroText} />}</Field>
      <fieldset><legend className="mb-3 font-display text-xl font-semibold">Preguntas frecuentes</legend>
        <ol className="border-t border-line">{faqs.map((f, i) => <li key={f.id} className="space-y-3 border-b border-line py-5">
          <Field id={`q-${f.id}`} label={`Pregunta ${i + 1}`} name={`q${i}`} maxLength={150} value={f.q} onChange={(e) => set(f.id, { q: e.target.value })} error={errorFor(`faqs.${i}.q`)} />
          <Field id={`a-${f.id}`} label={`Respuesta ${i + 1}`} name={`a${i}`} error={errorFor(`faqs.${i}.a`)}>{(p) => <textarea {...p} rows={2} maxLength={1000} className={area} value={f.a} onChange={(e) => set(f.id, { a: e.target.value })} />}</Field>
          <div className="flex gap-4 text-sm"><button type="button" className="link text-soft disabled:opacity-50" disabled={!i} aria-label={`Subir pregunta ${i + 1}`} onClick={() => move(i, -1)}>Subir</button><button type="button" className="link text-soft disabled:opacity-50" disabled={i === faqs.length - 1} aria-label={`Bajar pregunta ${i + 1}`} onClick={() => move(i, 1)}>Bajar</button><button type="button" className="link text-soft" aria-label={`Quitar pregunta ${i + 1}`} onClick={() => setFaqs((l) => l.filter((x) => x.id !== f.id))}>Quitar</button></div>
        </li>)}</ol>
        {faqs.length < 20 && <button type="button" className={`${buttonClass("secondary", true)} mt-4`} onClick={() => { setFaqs((l) => [...l, { q: "", a: "", id: next }]); setNext(next + 1); }}>Agregar pregunta</button>}
      </fieldset>
    </>}</Saved>
  );
}
export function PageForm({ page, isNew }: { page: { slug: string; title: string; body: string; published: boolean }; isNew: boolean }) {
  const router = useRouter();
  const [published, setPublished] = useState(page.published);
  return (
    <div className="space-y-10">
      <Saved label="Guardar página" save={async (f) => {
        const r = await a.savePage({ slug: page.slug, ...Object.fromEntries(f), published }, isNew);
        if (r.ok && isNew) router.replace(`/admin/contenido/paginas/${r.data}`);
        return r;
      }}>{(errorFor) => <>
        <Field label="Título" name="title" required maxLength={80} defaultValue={page.title} error={errorFor("title")} />
        {isNew && !page.slug && <Field label="Dirección" name="slug" required maxLength={60} error={errorFor("slug")} hint="Por ejemplo, becas quedará en /becas. No se puede cambiar después." />}
        <Field label="Contenido" name="body" error={errorFor("body")} hint="Una línea en blanco separa párrafos. Usa ## para un subtítulo, - para una lista, **negrita** y [texto](https://enlace).">{(p) => <textarea {...p} required rows={18} maxLength={30000} className={area} defaultValue={page.body} />}</Field>
        <Check label="Publicada" hint="Aparece en el pie del sitio." checked={published} onChange={setPublished} />
      </>}</Saved>
      {!isNew && <RunButton kind="danger" label="Eliminar página" confirm={`¿Eliminar “${page.title}”? No se puede deshacer.`} run={() => a.deletePage(page.slug)} to="/admin/contenido" />}
    </div>
  );
}

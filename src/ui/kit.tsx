import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const look = {
  primary: "bg-action text-on-action hover:bg-action-strong",
  secondary: "border border-field bg-panel text-ink hover:border-action hover:text-action",
  spark: "bg-[#ffb81c] text-[#15181b] hover:bg-[#ffc94d]",
  danger: "border border-danger text-danger hover:bg-danger-tint",
};
export const buttonClass = (kind: keyof typeof look = "primary", small = false) =>
  `inline-flex items-center justify-center gap-2 rounded-md font-semibold disabled:opacity-60 ${small ? "min-h-9 px-3 text-sm" : "min-h-12 px-5"} ${look[kind]}`;

export const ButtonLink = ({ kind, small, className = "", ...props }: ComponentProps<typeof Link> & { kind?: keyof typeof look; small?: boolean }) => (
  <Link {...props} className={`${buttonClass(kind, small)} ${className}`} />
);

export const inputClass =
  "w-full min-h-12 rounded-md border border-field bg-panel px-3.5 text-ink placeholder:text-soft aria-invalid:border-danger";

export function Field({ label, name, error, hint, children, ...props }: { label: string; name: string; error?: string; hint?: string; children?: (p: { id: string; name: string; "aria-invalid"?: true; "aria-describedby"?: string; className: string }) => ReactNode } & Omit<ComponentProps<"input">, "children">) {
  const id = props.id ?? `f-${name}`;
  const shared = { id, name, "aria-invalid": error ? (true as const) : undefined, "aria-describedby": error || hint ? `${id}-nota` : undefined, className: inputClass };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {children ? children(shared) : <input {...props} {...shared} />}
      {(error || hint) && <p id={`${id}-nota`} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-soft"}`}>{error ?? hint}</p>}
    </div>
  );
}

export function Notice({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p role={ok ? "status" : "alert"} className={`rounded-md px-4 py-3 ${ok ? "bg-tint" : "bg-danger-tint text-danger"}`}>{children}</p>;
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="border-y border-line py-14">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 max-w-prose text-soft">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export const Tag = ({ strong, children }: { strong?: boolean; children: ReactNode }) => (
  <span className={`inline-block whitespace-nowrap rounded-sm px-2 py-0.5 text-sm font-medium ${strong ? "bg-tint text-action" : "border border-line text-soft"}`}>{children}</span>
);

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 max-w-prose text-soft">{children}</p>}
    </div>
  );
}

export function Pager({ page, pages, url }: { page: number; pages: number; url: (page: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Páginas" className="mt-10 flex items-center justify-between border-t border-line pt-5">
      {page > 1 ? <ButtonLink kind="secondary" small href={url(page - 1)}>Anterior</ButtonLink> : <span />}
      <span className="num text-soft">Página {page} de {pages}</span>
      {page < pages ? <ButtonLink kind="secondary" small href={url(page + 1)}>Siguiente</ButtonLink> : <span />}
    </nav>
  );
}

export const Paragraphs = ({ text }: { text: string }) => (
  <div className="space-y-4">{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
);

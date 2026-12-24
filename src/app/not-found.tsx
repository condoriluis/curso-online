import { ButtonLink } from "@/ui/kit";

export default function NotFound() {
  return (
    <div className="wrap py-24">
      <h1 className="text-4xl sm:text-5xl">No encontramos esta página</h1>
      <p className="mt-3 max-w-prose text-lg text-soft">Puede que la dirección haya cambiado o que el curso ya no esté publicado.</p>
      <ButtonLink className="mt-7" href="/cursos">Ver cursos</ButtonLink>
    </div>
  );
}

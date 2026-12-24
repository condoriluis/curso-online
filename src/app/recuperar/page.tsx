import { Recover } from "@/ui/auth-forms";

export const metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function Page() {
  return <div className="wrap max-w-lg py-14"><h1 className="mb-7 text-4xl">Recuperar contraseña</h1><Recover /></div>;
}

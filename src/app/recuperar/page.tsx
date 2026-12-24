import { Recover } from "@/ui/auth-forms";
import { AuthFrame } from "@/ui/weave";

export const metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function Page() {
  return <AuthFrame><h1 className="mb-7 text-4xl">Recuperar contraseña</h1><Recover /></AuthFrame>;
}

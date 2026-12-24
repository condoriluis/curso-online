import { ButtonLink, PageTitle } from "@/ui/kit";

export const metadata = { title: "Sin permiso", robots: { index: false } };

export default function Forbidden() {
  return <div className="wrap py-20"><PageTitle title="Tu cuenta no tiene acceso aquí">Si crees que deberías tenerlo, pide a un administrador que revise tu cuenta.</PageTitle><ButtonLink href="/cuenta">Ir a mi cuenta</ButtonLink></div>;
}

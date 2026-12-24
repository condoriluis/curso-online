"use client";
import { deleteMyAccount } from "@/modules/users/actions";
import { useAction } from "./editor/action";
import { buttonClass, Field } from "./kit";

export function DeleteAccount({ email }: { email: string }) {
  const { pending, error, act } = useAction();
  // Recarga completa: no debe quedar en memoria nada de la cuenta.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  const leave = () => window.location.assign("/");
  return (
    <details><summary className="link w-fit cursor-pointer text-danger">Quiero eliminar mi cuenta</summary>
      <form className="mt-5 max-w-md space-y-5" onSubmit={(e) => { e.preventDefault(); const typed = String(new FormData(e.currentTarget).get("email")); act(() => deleteMyAccount(typed), leave); }}>
        <p>Perderás el acceso a tus cursos y a tu suscripción, tus notas y tus certificados, que dejarán de poder verificarse. Tus reseñas y preguntas quedan sin tu nombre. No se puede deshacer.</p>
        <p>Conservamos el registro de tus compras, con los datos de factura que hayas indicado, porque la contabilidad lo exige.</p>
        <Field id="correo-eliminar" label={`Escribe ${email} para confirmar`} name="email" type="email" required autoComplete="off" error={error?.message} />
        <button className={buttonClass("danger")} disabled={pending}>{pending ? "Eliminando…" : "Eliminar mi cuenta"}</button>
      </form>
    </details>
  );
}

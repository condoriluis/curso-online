"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { encode } from "uqr";
import { authClient } from "@/modules/auth/client";
import { useAuthForm } from "./auth-forms";
import { buttonClass, Field, Notice } from "./kit";

const field = (e: FormEvent<HTMLFormElement>, name: string) => String(new FormData(e.currentTarget).get(name) ?? "");

export function ProfileForm({ name }: { name: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { send, pending, notice } = useAuthForm();
  return (
    <form className="max-w-md space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      setSaved(false);
      const value = field(e, "name").trim();
      if (value && (await send(() => authClient.updateUser({ name: value })))) { setSaved(true); router.refresh(); }
    }}>
      <Field label="Nombre" name="name" required maxLength={80} defaultValue={name} autoComplete="name" />
      {notice}{saved && <Notice ok>Nombre guardado.</Notice>}
      <button className={buttonClass()} disabled={pending}>{pending ? "Guardando…" : "Guardar nombre"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [saved, setSaved] = useState(false);
  const { send, pending, notice } = useAuthForm();
  return (
    <form className="max-w-md space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      setSaved(false);
      const form = e.currentTarget;
      const currentPassword = field(e, "current"), newPassword = field(e, "password");
      if (await send(() => authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }))) { form.reset(); setSaved(true); }
    }}>
      <Field label="Contraseña actual" name="current" type="password" required autoComplete="current-password" />
      <Field label="Contraseña nueva" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" hint="Al menos 10 caracteres. Se cerrarán tus otras sesiones." />
      {notice}{saved && <Notice ok>Contraseña cambiada.</Notice>}
      <button className={buttonClass()} disabled={pending}>{pending ? "Guardando…" : "Cambiar contraseña"}</button>
    </form>
  );
}

function Qr({ value }: { value: string }) {
  const { data, size } = useMemo(() => encode(value, { border: 2 }), [value]);
  const path = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Código QR para tu aplicación de autenticación" className="size-52 rounded-md bg-white" shapeRendering="crispEdges"><path d={path} fill="#000" /></svg>;
}

export function TwoFactor({ enabled, required }: { enabled: boolean; required: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ totpURI: string; backupCodes: string[] } | null>(null);
  const [message, setMessage] = useState("");
  const { send, pending, notice } = useAuthForm();

  if (setup) {
    const secret = new URL(setup.totpURI).searchParams.get("secret") ?? "";
    return (
      <form className="space-y-6" onSubmit={async (e) => {
        e.preventDefault();
        const code = field(e, "code").replace(/\s/g, "");
        if (await send(() => authClient.twoFactor.verifyTotp({ code }))) { setSetup(null); setMessage("Verificación en dos pasos activada."); router.refresh(); }
      }}>
        <div className="grid gap-6 sm:grid-cols-[13rem_1fr]">
          <Qr value={setup.totpURI} />
          <div><h3 className="text-xl">1. Escanea el código</h3><p className="mt-2">Usa una aplicación como Google Authenticator, Authy o 1Password. Si no puedes escanear, escribe esta clave:</p><code className="mt-3 block break-all rounded-md bg-tint p-3" data-testid="clave-2fa">{secret}</code></div>
        </div>
        <div><h3 className="text-xl">2. Guarda tus códigos de respaldo</h3><p className="mt-2">Sirven para entrar si pierdes el teléfono. No volveremos a mostrarlos.</p>
          <ul className="num mt-3 grid grid-cols-2 gap-x-6 rounded-md bg-tint p-4 font-mono sm:max-w-md">{setup.backupCodes.map((c) => <li key={c}>{c}</li>)}</ul></div>
        <div className="max-w-md space-y-5"><h3 className="text-xl">3. Confirma</h3>
          <Field label="Código de 6 dígitos" name="code" required inputMode="numeric" autoComplete="one-time-code" />
          {notice}
          <button className={buttonClass()} disabled={pending}>{pending ? "Verificando…" : "Activar"}</button></div>
      </form>
    );
  }
  if (enabled && required) return <div className="space-y-4">{message && <Notice ok>{message}</Notice>}<p>Está activada. Tu cuenta administra el sitio, por eso no se puede desactivar.</p></div>;
  return (
    <form className="max-w-md space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      setMessage("");
      const password = field(e, "password");
      if (enabled) {
        if (await send(() => authClient.twoFactor.disable({ password }))) { setMessage("Verificación en dos pasos desactivada."); router.refresh(); }
        return;
      }
      const result = await send(() => authClient.twoFactor.enable({ password }));
      if (result?.data && "totpURI" in result.data) setSetup(result.data as { totpURI: string; backupCodes: string[] });
    }}>
      <p>{enabled ? "Está activada. Al ingresar te pedimos un código de tu aplicación." : "Agrega un código de tu teléfono al ingresar. Así, conocer tu contraseña no alcanza para entrar."}</p>
      {message && <Notice ok>{message}</Notice>}
      <Field id="clave-dos-pasos" label="Confirma tu contraseña" name="password" type="password" required autoComplete="current-password" />
      {notice}
      <button className={buttonClass(enabled ? "danger" : "primary")} disabled={pending}>{pending ? "Un momento…" : enabled ? "Desactivar" : "Configurar"}</button>
    </form>
  );
}

export function RevokeOthers() {
  const router = useRouter();
  const { send, pending, notice } = useAuthForm();
  return <div className="space-y-3"><button className={buttonClass("secondary", true)} disabled={pending} onClick={async () => { if (await send(() => authClient.revokeOtherSessions())) router.refresh(); }}>Cerrar las demás sesiones</button>{notice}</div>;
}

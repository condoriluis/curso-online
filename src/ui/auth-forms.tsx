"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { authClient, authMessage } from "@/modules/auth/client";
import { buttonClass, Field, Notice } from "./kit";

type Result = { error: { code?: string; status: number } | null };

/** Envía una llamada de autenticación y traduce sus errores. */
export function useAuthForm() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function send<T extends Result>(call: () => Promise<T>) {
    setPending(true);
    setError("");
    try {
      const result = await call();
      if (result.error) setError(authMessage(result.error));
      return result.error ? null : result;
    } catch {
      setError("No hay conexión con el servidor. Revisa tu internet y reintenta.");
      return null;
    } finally {
      setPending(false);
    }
  }
  return { error, pending, send, notice: error && <Notice ok={false}>{error}</Notice> };
}

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};
const Submit = ({ pending, children }: { pending: boolean; children: ReactNode }) => (
  <button className={`${buttonClass()} w-full`} disabled={pending}>{pending ? "Un momento…" : children}</button>
);

function Google({ next }: { next: string }) {
  const { send, pending, notice } = useAuthForm();
  return (
    <div className="space-y-3">
      <button type="button" disabled={pending} className={`${buttonClass("secondary")} w-full`} onClick={() => send(() => authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL: "/ingresar?error=google" }))}>Continuar con Google</button>
      {notice}
      <p className="text-center text-sm text-soft">o con tu correo</p>
    </div>
  );
}

export function SignIn({ next, google }: { next: string; google: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<"password" | "code" | "backup">("password");
  const { send, pending, notice } = useAuthForm();
  const enter = () => { router.replace(next); router.refresh(); };

  if (step !== "password") {
    const backup = step === "backup";
    return (
      <form key={step} className="space-y-5" onSubmit={async (e) => {
        const code = values(e).code!.replace(/\s/g, "");
        const ok = await send(() => (backup ? authClient.twoFactor.verifyBackupCode({ code }) : authClient.twoFactor.verifyTotp({ code })));
        if (ok) enter();
      }}>
        <Field label={backup ? "Código de respaldo" : "Código de 6 dígitos"} name="code" required autoFocus autoComplete="one-time-code" inputMode={backup ? "text" : "numeric"} hint={backup ? "Cada código sirve una sola vez." : "Ábrelo en tu aplicación de autenticación."} />
        {notice}
        <Submit pending={pending}>Verificar</Submit>
        <button type="button" className="link" onClick={() => setStep(backup ? "code" : "backup")}>{backup ? "Usar la aplicación" : "Usar un código de respaldo"}</button>
      </form>
    );
  }
  return (
    <div className="space-y-5">
      {google && <Google next={next} />}
      <form className="space-y-5" onSubmit={async (e) => {
        const { email, password } = values(e);
        const result = await send(() => authClient.signIn.email({ email: email!, password: password!, callbackURL: next }));
        if (!result) return;
        if (result.data && "twoFactorRedirect" in result.data && result.data.twoFactorRedirect) setStep("code");
        else enter();
      }}>
        <Field label="Correo" name="email" type="email" required autoComplete="email" />
        <Field label="Contraseña" name="password" type="password" required autoComplete="current-password" />
        {notice}
        <Submit pending={pending}>Ingresar</Submit>
      </form>
      <p className="flex flex-wrap justify-between gap-3"><Link className="link" href="/recuperar">Olvidé mi contraseña</Link><Link className="link" href={`/registro?next=${encodeURIComponent(next)}`}>Crear cuenta</Link></p>
    </div>
  );
}

const Sent = ({ children }: { children: ReactNode }) => <div className="space-y-3" role="status"><h2 className="text-2xl">Revisa tu correo</h2><p>{children}</p><p className="text-soft">Si no lo ves en unos minutos, mira en la carpeta de no deseados.</p></div>;

export function SignUp({ next, google, legal }: { next: string; google: boolean; legal: { slug: string; title: string }[] }) {
  const [email, setEmail] = useState("");
  const { send, pending, notice } = useAuthForm();
  if (email) return <Sent>Si {email} puede registrarse, le enviamos un enlace para confirmar la cuenta. Si ya tenías una, ingresa con ella.</Sent>;
  return (
    <div className="space-y-5">
      {google && <Google next={next} />}
      <form className="space-y-5" onSubmit={async (e) => {
        const v = values(e);
        if (await send(() => authClient.signUp.email({ name: v.name!.trim(), email: v.email!, password: v.password!, callbackURL: next }))) setEmail(v.email!);
      }}>
        <Field label="Nombre" name="name" required maxLength={80} autoComplete="name" hint="Aparecerá en tus reseñas y certificados." />
        <Field label="Correo" name="email" type="email" required autoComplete="email" />
        <Field label="Contraseña" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" hint="Al menos 10 caracteres. Una frase larga funciona bien." />
        {notice}
        <Submit pending={pending}>Crear cuenta</Submit>
      </form>
      {legal.length > 0 && <p className="text-sm text-soft">Al crear una cuenta aceptas: {legal.map((l, i) => <span key={l.slug}>{i > 0 && ", "}<Link className="link" href={`/${l.slug}`}>{l.title}</Link></span>)}.</p>}
      <p>¿Ya tienes cuenta? <Link className="link" href={`/ingresar?next=${encodeURIComponent(next)}`}>Ingresar</Link></p>
    </div>
  );
}

export function Recover() {
  const [email, setEmail] = useState("");
  const { send, pending, notice } = useAuthForm();
  if (email) return <Sent>Si hay una cuenta con {email}, le enviamos un enlace para crear una contraseña nueva.</Sent>;
  return (
    <form className="space-y-5" onSubmit={async (e) => {
      const v = values(e);
      if (await send(() => authClient.requestPasswordReset({ email: v.email!, redirectTo: "/restablecer" }))) setEmail(v.email!);
    }}>
      <Field label="Correo" name="email" type="email" required autoComplete="email" />
      {notice}
      <Submit pending={pending}>Enviar enlace</Submit>
      <Link className="link" href="/ingresar">Volver a ingresar</Link>
    </form>
  );
}

export function ResetPassword({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { send, pending, notice } = useAuthForm();
  if (done) return <div className="space-y-5"><Notice ok>Contraseña guardada. Cerramos las demás sesiones por seguridad.</Notice><Link className={buttonClass()} href="/ingresar">Ingresar</Link></div>;
  return (
    <form className="space-y-5" onSubmit={async (e) => {
      const { password } = values(e);
      if (await send(() => authClient.resetPassword({ newPassword: password!, token }))) setDone(true);
    }}>
      <Field label="Contraseña nueva" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" hint="Al menos 10 caracteres." />
      {notice}
      <Submit pending={pending}>Guardar contraseña</Submit>
    </form>
  );
}

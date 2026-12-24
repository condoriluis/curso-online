import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { env } from "@/env";

export type Mail = { to: string; subject: string; text: string; url?: string; action?: string };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function html(mail: Mail) {
  const button = mail.url
    ? `<p style="margin:28px 0"><a href="${escape(mail.url)}" style="background:#0f5a43;color:#fff;padding:13px 20px;border-radius:4px;text-decoration:none;font-weight:600">${escape(mail.action ?? "Abrir")}</a></p><p style="font-size:13px;color:#56635d">Si el botón no funciona, copia este enlace:<br>${escape(mail.url)}</p>`
    : "";
  return `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#14201b;line-height:1.55"><h1 style="font-size:22px">${escape(mail.subject)}</h1><p>${escape(mail.text)}</p>${button}</div>`;
}

export async function sendMail(mail: Mail) {
  const { SMTP_URL, MAIL_FROM, MAIL_DIR } = env();
  if (!SMTP_URL) {
    const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), MAIL_DIR ?? ".mail");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${Date.now()}-${crypto.randomUUID()}.json`), JSON.stringify(mail, null, 2));
    return;
  }
  await nodemailer.createTransport(SMTP_URL).sendMail({
    from: MAIL_FROM,
    to: mail.to,
    subject: mail.subject,
    text: mail.url ? `${mail.text}\n\n${mail.url}` : mail.text,
    html: html(mail),
  });
}

import { NextResponse, type NextRequest } from "next/server";

/** Una ruta mal codificada o un carácter nulo, que PostgreSQL no admite, nunca viene de un enlace del sitio. */
function malformed({ pathname, search }: URL) {
  try { return decodeURIComponent(pathname).includes("\0") || /%00/.test(search); } catch { return true; }
}

/** Política de contenido con un código único por visita. */
export function proxy(request: NextRequest) {
  if (malformed(request.nextUrl)) return new NextResponse(null, { status: 400 });
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://lh3.googleusercontent.com",
    "font-src 'self'",
    // blob: permite leer la duración de un video antes de subirlo.
    "media-src 'self' blob:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [{ source: "/((?!api|_next/static|_next/image|icon.svg|robots.txt|sitemap.xml).*)" }],
};

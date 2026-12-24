import type { MetadataRoute } from "next";
import { env } from "@/env";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/cuenta", "/aprender", "/avisos", "/carrito", "/pagar", "/pedidos", "/certificados/", "/instructor$", "/instructor/", "/api"] }, sitemap: `${env().APP_URL}/sitemap.xml` };
}

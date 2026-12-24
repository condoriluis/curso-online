"use server";
import { cookies } from "next/headers";

export async function setTheme(theme: "light" | "dark") {
  (await cookies()).set("tema", theme === "dark" ? "dark" : "light", { path: "/", maxAge: 31536000, sameSite: "lax", httpOnly: true });
}

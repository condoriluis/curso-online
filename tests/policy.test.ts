import { describe, expect, it } from "vitest";
import { canApplyAsInstructor, canTeach, canUseAdmin, canViewCourse, safeNext, type Actor } from "@/modules/auth/policy";

const actor = (x: Partial<Actor> = {}): Actor => ({ id: "a", role: "USER", status: "ACTIVE", twoFactorEnabled: false, isInstructor: false, ...x });
const admin = actor({ role: "ADMIN", twoFactorEnabled: true });

describe("permisos", () => {
  it("el panel exige rol, cuenta activa y dos pasos", () => {
    expect(canUseAdmin(admin)).toBe(true);
    expect(canUseAdmin({ ...admin, twoFactorEnabled: false })).toBe(false);
    expect(canUseAdmin({ ...admin, status: "SUSPENDED" })).toBe(false);
    expect(canUseAdmin(actor({ twoFactorEnabled: true, isInstructor: true }))).toBe(false);
    expect(canUseAdmin(null)).toBe(false);
  });
  it("un borrador solo lo ven sus instructores y administradores", () => {
    const draft = { status: "DRAFT", instructorIds: ["a"] };
    expect(canViewCourse(null, draft)).toBe(false);
    expect(canViewCourse(actor(), draft)).toBe(false);
    expect(canViewCourse(actor({ isInstructor: true }), draft)).toBe(true);
    expect(canViewCourse(actor({ id: "b", isInstructor: true }), draft)).toBe(false);
    expect(canViewCourse(actor({ isInstructor: true, status: "SUSPENDED" }), draft)).toBe(false);
    expect(canViewCourse(admin, draft)).toBe(true);
    expect(canViewCourse(null, { ...draft, status: "PUBLISHED" })).toBe(true);
  });
  it("no admite solicitudes duplicadas ni de instructores", () => {
    expect(canApplyAsInstructor(actor(), false)).toBe(true);
    expect(canApplyAsInstructor(actor(), true)).toBe(false);
    expect(canApplyAsInstructor(actor({ isInstructor: true }), false)).toBe(false);
    expect(canTeach(actor({ isInstructor: true }))).toBe(true);
  });
  it.each(["https://malo.example", "//malo.example", "/\\malo.example", "javascript:alert(1)", "/a\\b", "/\t/malo.example", "", undefined])("rechaza el destino %s", (v) => expect(safeNext(v)).toBe("/cuenta"));
  it("acepta rutas internas", () => expect(safeNext("/cursos?q=a%20b")).toBe("/cursos?q=a%20b"));
});

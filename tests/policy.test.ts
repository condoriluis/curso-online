import { describe, expect, it } from "vitest";
import { canApplyAsInstructor, canTeach, canUseAdmin, canViewAsset, canViewCourse, safeNext, sessionExpired, type Actor } from "@/modules/auth/policy";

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
  it("una sesión de administración dura 12 horas; las demás no cambian", () => {
    const at = new Date("2027-01-01T00:00:00Z"), later = (h: number) => new Date(at.getTime() + h * 3600_000);
    expect(sessionExpired("ADMIN", at, later(11.9))).toBe(false);
    expect(sessionExpired("ADMIN", at, later(12.1))).toBe(true);
    expect(sessionExpired("USER", at, later(200))).toBe(false);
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
  it("un archivo de pago solo lo ven quienes editan el curso", () => {
    const course = { status: "PUBLISHED", instructorIds: ["a"] };
    const none = { course, enrollment: null, isCover: false, isTrailer: false, lesson: { isPreview: false, isVisible: true } };
    expect(canViewAsset(null, none)).toBe(false);
    expect(canViewAsset(actor(), none)).toBe(false);
    expect(canViewAsset(actor({ isInstructor: true }), none)).toBe(true);
    expect(canViewAsset(actor({ id: "b", isInstructor: true }), none)).toBe(false);
    expect(canViewAsset(admin, none)).toBe(true);
    const student = { ...none, enrollment: "ACTIVE" as const };
    expect(canViewAsset(actor(), student)).toBe(true);
    expect(canViewAsset(actor({ status: "SUSPENDED" }), student)).toBe(false);
    expect(canViewAsset(actor(), { ...student, enrollment: "REVOKED" })).toBe(false);
    expect(canViewAsset(actor(), { ...student, lesson: { isPreview: false, isVisible: false } })).toBe(false);
    expect(canViewAsset(actor(), { ...student, course: { ...course, status: "ARCHIVED" } })).toBe(true);
    expect(canViewAsset(actor(), { ...student, course: { ...course, status: "DRAFT" } })).toBe(false);
    expect(canViewAsset(null, { ...none, lesson: { isPreview: true, isVisible: true } })).toBe(true);
    expect(canViewAsset(null, { ...none, lesson: { isPreview: true, isVisible: false } })).toBe(false);
    expect(canViewAsset(null, { ...none, isCover: true })).toBe(true);
    expect(canViewAsset(null, { ...none, isCover: true, course: { ...course, status: "DRAFT" } })).toBe(false);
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

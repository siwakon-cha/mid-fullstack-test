import { parseLoginForm, parseRegisterForm } from "@/lib/validation/auth";
import { formData } from "@test/fixtures";

const validRegister = {
  firstName: "Somchai",
  lastName: "Jaidee",
  email: "somchai@example.com",
  password: "Password123",
  confirmPassword: "Password123",
};

describe("parseRegisterForm", () => {
  it("ข้อมูลถูกต้อง → ok และไม่ส่ง confirmPassword ไป API", () => {
    expect(parseRegisterForm(formData(validRegister))).toEqual({
      ok: true,
      data: { firstName: "Somchai", lastName: "Jaidee", email: "somchai@example.com", password: "Password123" },
    });
  });

  it("ตัดช่องว่างหน้า-หลังชื่อและอีเมล แต่ไม่ตัดรหัสผ่าน", () => {
    const result = parseRegisterForm(
      formData({ ...validRegister, firstName: "  Somchai ", email: " somchai@example.com ", password: " Password123 ", confirmPassword: " Password123 " }),
    );
    expect(result).toMatchObject({ ok: true, data: { firstName: "Somchai", email: "somchai@example.com", password: " Password123 " } });
  });

  it.each([
    ["firstName", { firstName: "   " }],
    ["firstName", { firstName: "ก".repeat(101) }],
    ["lastName", { lastName: "" }],
    ["email", { email: "not-an-email" }],
    ["email", { email: "a@b" }],
    ["password", { password: "short", confirmPassword: "short" }],
    ["password", { password: "a".repeat(73), confirmPassword: "a".repeat(73) }],
    ["confirmPassword", { confirmPassword: "Different1" }],
  ])("error ที่ช่อง %s (%j)", (field, override) => {
    const result = parseRegisterForm(formData({ ...validRegister, ...override }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors)).toEqual([field]);
  });

  it("รหัสผ่านยาว 8 และ 72 ตัวพอดีผ่าน (ขอบเขต)", () => {
    for (const pw of ["a".repeat(8), "a".repeat(72)]) {
      expect(parseRegisterForm(formData({ ...validRegister, password: pw, confirmPassword: pw })).ok).toBe(true);
    }
  });
});

describe("parseLoginForm", () => {
  it("ข้อมูลถูกต้อง", () => {
    expect(parseLoginForm(formData({ email: " a@b.com ", password: "x" }))).toEqual({
      ok: true,
      data: { email: "a@b.com", password: "x" },
    });
  });

  it("ไม่กรอกอะไรเลย → error ทั้ง 2 ช่อง", () => {
    const result = parseLoginForm(new FormData());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "password"]);
  });
});

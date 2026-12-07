import type { LoginRequest, RegisterRequest } from "@/types/api";

type ParseResult<T> = { ok: true; data: T } | { ok: false; fieldErrors: Record<string, string> };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

export function parseLoginForm(formData: FormData): ParseResult<LoginRequest> {
    const email = str(formData, "email");
    const password = String(formData.get("password") ?? "");
    const errors: Record<string, string> = {};
    if (!EMAIL_RE.test(email)) errors.email = "รูปแบบอีเมลไม่ถูกต้อง";
    if (!password) errors.password = "กรุณากรอกรหัสผ่าน";
    return Object.keys(errors).length ? { ok: false, fieldErrors: errors } : { ok: true, data: { email, password } };
}

export function parseRegisterForm(formData: FormData): ParseResult<RegisterRequest> {
    const firstName = str(formData, "firstName");
    const lastName = str(formData, "lastName");
    const email = str(formData, "email");
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    const errors: Record<string, string> = {};
    if (!firstName || firstName.length > 100) errors.firstName = "กรุณากรอกชื่อ (ไม่เกิน 100 ตัวอักษร)";
    if (!lastName || lastName.length > 100) errors.lastName = "กรุณากรอกนามสกุล (ไม่เกิน 100 ตัวอักษร)";
    if (!EMAIL_RE.test(email)) errors.email = "รูปแบบอีเมลไม่ถูกต้อง";
    if (password.length < 8 || password.length > 72) errors.password = "รหัสผ่านต้องยาว 8–72 ตัวอักษร"; // bcrypt max size 72 bytes
    if (password !== confirmPassword) errors.confirmPassword = "รหัสผ่านไม่ตรงกัน";

    return Object.keys(errors).length
        ? { ok: false, fieldErrors: errors }
        : { ok: true, data: { firstName, lastName, email, password } };
}
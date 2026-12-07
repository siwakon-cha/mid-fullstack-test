import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { loginAction } from "@/app/(auth)/actions";
import type { ActionState } from "@/lib/action-state";
import { deferred } from "@test/deferred";

jest.mock("@/app/(auth)/actions", () => ({ loginAction: jest.fn() }));
const mockLogin = jest.mocked(loginAction);

async function fillAndSubmit(email = "user@example.com", password = "User@1234") {
  await userEvent.type(screen.getByLabelText("อีเมล"), email);
  await userEvent.type(screen.getByLabelText("รหัสผ่าน"), password);
  await userEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));
}

describe("<LoginForm>", () => {
  it("มีช่องอีเมล/รหัสผ่านที่บังคับกรอก และ autocomplete ถูกต้อง", () => {
    render(<LoginForm />);
    expect(screen.getByLabelText("อีเมล")).toBeRequired();
    expect(screen.getByLabelText("อีเมล")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("รหัสผ่าน")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("รหัสผ่าน")).toHaveAttribute("autocomplete", "current-password");
  });

  it("ส่งค่าที่กรอก + next ไปให้ action", async () => {
    mockLogin.mockResolvedValue({ status: "idle" });
    const { container } = render(<LoginForm next="/my-bookings" />);
    expect(container.querySelector('input[name="next"]')).toHaveValue("/my-bookings");

    await fillAndSubmit();

    const fd = mockLogin.mock.calls[0][1];
    expect(Object.fromEntries(fd)).toEqual({ email: "user@example.com", password: "User@1234", next: "/my-bookings" });
  });

  it("ระหว่างรอ server → ปุ่มขึ้น 'กำลังเข้าสู่ระบบ...' และกดซ้ำไม่ได้", async () => {
    const pending = deferred<ActionState>();
    mockLogin.mockReturnValue(pending.promise);
    render(<LoginForm />);

    await fillAndSubmit();

    expect(await screen.findByRole("button", { name: "กำลังเข้าสู่ระบบ..." })).toBeDisabled();
    pending.resolve({ status: "idle" });
    expect(await screen.findByRole("button", { name: "เข้าสู่ระบบ" })).toBeEnabled();
  });

  it("รหัสผิด (error ไม่มี field) → แสดงกล่อง alert", async () => {
    mockLogin.mockResolvedValue({ status: "error", message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
    render(<LoginForm />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  });

  it("error ราย field → แสดงใต้ช่องนั้น และไม่แสดงกล่อง alert ซ้ำ", async () => {
    mockLogin.mockResolvedValue({ status: "error", message: "กรุณาตรวจสอบข้อมูล", fieldErrors: { email: "รูปแบบอีเมลไม่ถูกต้อง" } });
    render(<LoginForm />);
    await fillAndSubmit();
    expect(await screen.findByText("รูปแบบอีเมลไม่ถูกต้อง")).toBeInTheDocument();
    expect(screen.getByLabelText("อีเมล")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ค่าที่กรอกไว้ไม่หายหลัง error (ผู้ใช้ไม่ต้องพิมพ์ใหม่)", async () => {
    mockLogin.mockResolvedValue({ status: "error", message: "ผิด" });
    render(<LoginForm />);
    await fillAndSubmit("keep@example.com");
    await screen.findByRole("alert");
    expect(screen.getByLabelText("อีเมล")).toHaveValue("keep@example.com");
  });
});

// Flow test: real forms and server actions; only the API layer is mocked.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { loginAction, logoutAction, registerAction } from "@/app/(auth)/actions";
import { LoginForm } from "@/app/(auth)/login/login-form";
import LoginPage from "@/app/(auth)/login/page";
import RegisterPage from "@/app/(auth)/register/page";
import { getCurrentUser, login, logout, register } from "@/lib/api/auth";
import { idleState } from "@/lib/action-state";
import { RedirectError } from "@test/next-navigation";
import { apiError, formData, userFixture } from "@test/fixtures";
import { pageProps } from "@test/page";

jest.mock("@/lib/api/auth", () => ({
  getCurrentUser: jest.fn(),
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
}));
const mocked = {
  getCurrentUser: jest.mocked(getCurrentUser),
  login: jest.mocked(login),
  register: jest.mocked(register),
  logout: jest.mocked(logout),
};

const validRegister = {
  firstName: "Somchai",
  lastName: "Jaidee",
  email: "somchai@example.com",
  password: "Password123",
  confirmPassword: "Password123",
};

describe("สมัครสมาชิก", () => {
  it("ข้อมูลครบ → เรียก API (ไม่ส่ง confirmPassword) แล้วพาไปหน้ารายการอีเวนต์", async () => {
    mocked.register.mockResolvedValue(userFixture);

    await expect(registerAction(idleState, formData(validRegister))).rejects.toEqual(new RedirectError("/events"));
    expect(mocked.register).toHaveBeenCalledWith({
      firstName: "Somchai",
      lastName: "Jaidee",
      email: "somchai@example.com",
      password: "Password123",
    });
  });

  it("ข้อมูลไม่ถูกต้อง → ตอบ error ราย field และไม่เรียก API", async () => {
    const state = await registerAction(idleState, formData({ ...validRegister, email: "bad", confirmPassword: "x" }));
    expect(state).toMatchObject({ status: "error", fieldErrors: { email: expect.any(String), confirmPassword: expect.any(String) } });
    expect(mocked.register).not.toHaveBeenCalled();
  });

  it("อีเมลซ้ำ (EMAIL_TAKEN) → error ไปอยู่ที่ช่องอีเมล", async () => {
    mocked.register.mockRejectedValue(apiError(409, "EMAIL_TAKEN", "อีเมลนี้ถูกใช้แล้ว"));
    await expect(registerAction(idleState, formData(validRegister))).resolves.toEqual({
      status: "error",
      message: "อีเมลนี้ถูกใช้แล้ว",
      fieldErrors: { email: "อีเมลนี้ถูกใช้แล้ว" },
    });
  });

  it("login อยู่แล้วเปิดหน้าสมัคร → redirect ไป /events", async () => {
    mocked.getCurrentUser.mockResolvedValue(userFixture);
    await expect(RegisterPage()).rejects.toEqual(new RedirectError("/events"));
  });

  it("ยังไม่ login → เห็นฟอร์มสมัคร + ลิงก์ไปหน้า login", async () => {
    mocked.getCurrentUser.mockResolvedValue(null);
    render(await RegisterPage());
    expect(screen.getByRole("heading", { name: "สมัครสมาชิก" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เข้าสู่ระบบ" })).toHaveAttribute("href", "/login");
  });
});

describe("เข้าสู่ระบบ", () => {
  it("สำเร็จ → กลับไปหน้าที่ตั้งใจจะเข้า (?next=)", async () => {
    mocked.login.mockResolvedValue(userFixture);
    const fd = formData({ email: "user@example.com", password: "User@1234", next: "/my-bookings" });
    await expect(loginAction(idleState, fd)).rejects.toEqual(new RedirectError("/my-bookings"));
  });

  it("next ชี้ไปเว็บอื่น → ไม่ทำตาม ไปหน้า /events แทน (กัน open redirect)", async () => {
    mocked.login.mockResolvedValue(userFixture);
    const fd = formData({ email: "user@example.com", password: "User@1234", next: "https://evil.com" });
    await expect(loginAction(idleState, fd)).rejects.toEqual(new RedirectError("/events"));
  });

  it("กรอกผิดรูปแบบในฟอร์ม → เห็น error ใต้ช่อง โดยไม่ยิง API", async () => {
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("อีเมล"), "user@nodot");
    await userEvent.type(screen.getByLabelText("รหัสผ่าน"), "x");
    await userEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(await screen.findByText("รูปแบบอีเมลไม่ถูกต้อง")).toBeInTheDocument();
    expect(mocked.login).not.toHaveBeenCalled();
  });

  it("รหัสผ่านผิด → เห็นข้อความจาก backend ในฟอร์ม", async () => {
    mocked.login.mockRejectedValue(apiError(401, "INVALID_CREDENTIALS", "อีเมลหรือรหัสผ่านไม่ถูกต้อง"));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("อีเมล"), "user@example.com");
    await userEvent.type(screen.getByLabelText("รหัสผ่าน"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  });

  it("หน้า login ส่ง ?next= ต่อให้ฟอร์ม", async () => {
    mocked.getCurrentUser.mockResolvedValue(null);
    const { container } = render(await LoginPage(pageProps({ searchParams: { next: "/admin/events" } })));
    expect(container.querySelector('input[name="next"]')).toHaveValue("/admin/events");
  });

  it("error ที่ไม่ใช่จาก API (เช่น network) → throw ต่อให้ error boundary", async () => {
    mocked.login.mockRejectedValue(new TypeError("fetch failed"));
    await expect(loginAction(idleState, formData({ email: "a@b.com", password: "x" }))).rejects.toThrow("fetch failed");
  });
});

describe("ออกจากระบบ", () => {
  it("ลบ cookie แล้วกลับหน้า /events", async () => {
    await expect(logoutAction()).rejects.toEqual(new RedirectError("/events"));
    expect(mocked.logout).toHaveBeenCalledTimes(1);
  });
});

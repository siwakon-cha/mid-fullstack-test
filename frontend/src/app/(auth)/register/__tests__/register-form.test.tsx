import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegisterForm } from "@/app/(auth)/register/register-form";
import { registerAction } from "@/app/(auth)/actions";

jest.mock("@/app/(auth)/actions", () => ({ registerAction: jest.fn() }));
const mockRegister = jest.mocked(registerAction);

async function fillForm() {
  await userEvent.type(screen.getByLabelText("ชื่อ"), "Somchai");
  await userEvent.type(screen.getByLabelText("นามสกุล"), "Jaidee");
  await userEvent.type(screen.getByLabelText("อีเมล"), "somchai@example.com");
  await userEvent.type(screen.getByLabelText("รหัสผ่าน"), "Password123");
  await userEvent.type(screen.getByLabelText("ยืนยันรหัสผ่าน"), "Password123");
}

describe("<RegisterForm>", () => {
  it("มีครบทุกช่องตามโจทย์ (ชื่อ นามสกุล อีเมล รหัสผ่าน ยืนยันรหัสผ่าน)", () => {
    render(<RegisterForm />);
    for (const label of ["ชื่อ", "นามสกุล", "อีเมล", "รหัสผ่าน", "ยืนยันรหัสผ่าน"]) {
      expect(screen.getByLabelText(label)).toBeRequired();
    }
    expect(screen.getByLabelText("รหัสผ่าน")).toHaveAttribute("minlength", "8");
    expect(screen.getByLabelText("รหัสผ่าน")).toHaveAttribute("maxlength", "72");
  });

  it("ส่งข้อมูลทั้งหมดไปให้ action (ไม่มีช่อง role ให้ผู้ใช้เลือกเอง)", async () => {
    mockRegister.mockResolvedValue({ status: "idle" });
    render(<RegisterForm />);
    await fillForm();
    await userEvent.click(screen.getByRole("button", { name: "สมัครสมาชิก" }));

    expect(Object.fromEntries(mockRegister.mock.calls[0][1])).toEqual({
      firstName: "Somchai",
      lastName: "Jaidee",
      email: "somchai@example.com",
      password: "Password123",
      confirmPassword: "Password123",
    });
  });

  it("อีเมลซ้ำ → แสดง error ใต้ช่องอีเมล", async () => {
    mockRegister.mockResolvedValue({
      status: "error",
      message: "อีเมลนี้ถูกใช้แล้ว",
      fieldErrors: { email: "อีเมลนี้ถูกใช้แล้ว" },
    });
    render(<RegisterForm />);
    await fillForm();
    await userEvent.click(screen.getByRole("button", { name: "สมัครสมาชิก" }));

    expect(await screen.findByLabelText("อีเมล")).toHaveAccessibleDescription("อีเมลนี้ถูกใช้แล้ว");
  });

  it("error ทั่วไป → แสดงกล่อง alert", async () => {
    mockRegister.mockResolvedValue({ status: "error", message: "ระบบขัดข้อง" });
    render(<RegisterForm />);
    await fillForm();
    await userEvent.click(screen.getByRole("button", { name: "สมัครสมาชิก" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ระบบขัดข้อง");
  });
});

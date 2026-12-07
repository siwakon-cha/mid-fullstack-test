import { render, screen } from "@testing-library/react";
import { FormField } from "@/components/ui/form-field";

describe("<FormField>", () => {
  it("label ผูกกับ input (คลิก label แล้ว focus / screen reader อ่านชื่อช่องได้)", () => {
    render(<FormField label="อีเมล" name="email" type="email" required />);
    const input = screen.getByLabelText("อีเมล");
    expect(input).toHaveAttribute("name", "email");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-invalid", "false");
  });

  it("มี error → แสดงข้อความ, aria-invalid และผูก error กับ input", () => {
    render(<FormField label="อีเมล" name="email" error="รูปแบบอีเมลไม่ถูกต้อง" />);
    const input = screen.getByLabelText("อีเมล");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("รูปแบบอีเมลไม่ถูกต้อง");
    expect(input).toHaveClass("border-red-400");
  });

  it("defaultValue (ใช้ในฟอร์มแก้ไข)", () => {
    render(<FormField label="ชื่อ" name="name" defaultValue="Jazz" />);
    expect(screen.getByLabelText("ชื่อ")).toHaveValue("Jazz");
  });
});

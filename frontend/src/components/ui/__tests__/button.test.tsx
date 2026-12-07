import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, buttonStyles } from "@/components/ui/button";

describe("<Button>", () => {
  it("แสดงข้อความและกดได้", async () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>บันทึก</Button>);

    await userEvent.click(screen.getByRole("button", { name: "บันทึก" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("isLoading → แสดง loadingText, disabled และ aria-busy (กันกดซ้ำตอนรอ server)", async () => {
    const onClick = jest.fn();
    render(
      <Button isLoading loadingText="กำลังบันทึก..." onClick={onClick}>
        บันทึก
      </Button>,
    );

    const button = screen.getByRole("button");
    expect(button).toHaveTextContent(/^กำลังบันทึก\.\.\.$/);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg")).toBeInTheDocument();

    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("loadingText default", () => {
    render(<Button isLoading>x</Button>);
    expect(screen.getByRole("button")).toHaveTextContent("กำลังดำเนินการ...");
  });

  it("ส่ง props อื่นต่อให้ <button> (type, disabled, className)", () => {
    render(
      <Button type="submit" disabled className="w-full">
        ส่ง
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toBeDisabled();
    expect(button).toHaveClass("w-full");
  });
});

describe("buttonStyles", () => {
  it("ใช้กับ <Link> ให้หน้าตาเหมือนปุ่ม ตาม variant/size", () => {
    expect(buttonStyles()).toContain("bg-indigo-600");
    expect(buttonStyles({ variant: "danger", size: "sm" })).toEqual(expect.stringContaining("text-red-600"));
    expect(buttonStyles({ variant: "danger", size: "sm" })).toContain("px-3");
    expect(buttonStyles({ className: "w-full" })).toMatch(/w-full$/);
  });
});

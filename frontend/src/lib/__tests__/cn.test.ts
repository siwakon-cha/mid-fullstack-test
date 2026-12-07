import { cn } from "@/lib/cn";

describe("cn", () => {
  it("รวม class และตัดค่าเท็จทิ้ง (ใช้กับ class แบบมีเงื่อนไข)", () => {
    expect(cn("a", false, null, undefined, "", "b")).toBe("a b");
  });
});

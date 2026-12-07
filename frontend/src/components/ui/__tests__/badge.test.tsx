import { render, screen } from "@testing-library/react";
import { Badge } from "@/components/ui/badge";

describe("<Badge>", () => {
  it("tone default เป็น gray", () => {
    render(<Badge>ปกติ</Badge>);
    expect(screen.getByText("ปกติ")).toHaveClass("bg-gray-100");
  });

  it.each([
    ["green", "bg-green-100"],
    ["red", "bg-red-100"],
    ["amber", "bg-amber-100"],
    ["blue", "bg-blue-100"],
  ] as const)("tone %s", (tone, cls) => {
    render(<Badge tone={tone}>x</Badge>);
    expect(screen.getByText("x")).toHaveClass(cls);
  });
});

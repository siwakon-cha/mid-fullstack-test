import { render } from "@testing-library/react";
import { Spinner } from "@/components/ui/spinner";

describe("<Spinner>", () => {
  it("aria-hidden และรับ className เพิ่มได้", () => {
    const { container } = render(<Spinner className="size-6" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden");
    expect(svg).toHaveClass("animate-spin", "size-6");
  });
});

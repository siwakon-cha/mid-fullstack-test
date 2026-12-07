import { render } from "@testing-library/react";
import { Skeleton } from "@/components/ui/skeleton";

describe("<Skeleton>", () => {
  it("aria-hidden และ animate-pulse", () => {
    const { container } = render(<Skeleton className="h-5" />);
    expect(container.firstChild).toHaveAttribute("aria-hidden");
    expect(container.firstChild).toHaveClass("animate-pulse", "h-5");
  });
});

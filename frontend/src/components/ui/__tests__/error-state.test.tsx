import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ErrorState } from "@/components/ui/error-state";

describe("<ErrorState>", () => {
  it("แสดงหัวข้อ และกด 'ลองอีกครั้ง' → เรียก onRetry", async () => {
    const onRetry = jest.fn();
    render(<ErrorState title="โหลดไม่สำเร็จ" onRetry={onRetry} />);

    expect(screen.getByRole("heading", { name: "โหลดไม่สำเร็จ" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "ลองอีกครั้ง" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

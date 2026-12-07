import { render, screen } from "@testing-library/react";
import { Alert } from "@/components/ui/alert";

describe("<Alert>", () => {
  it("error → role=alert (screen reader อ่านทันที)", () => {
    render(<Alert type="error">เกิดข้อผิดพลาด</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("เกิดข้อผิดพลาด");
  });

  it.each(["success", "info"] as const)("%s → role=status (ไม่ขัดจังหวะผู้ใช้)", (type) => {
    render(<Alert type={type}>ok</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("ok");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

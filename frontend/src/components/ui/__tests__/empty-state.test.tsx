import { render, screen } from "@testing-library/react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";

describe("<EmptyState>", () => {
  it("แสดงหัวข้อ, คำอธิบาย และ action", () => {
    render(<EmptyState title="ยังไม่มีการจอง" description="ลองจองดู" action={<Link href="/events">ดูอีเวนต์</Link>} />);
    expect(screen.getByRole("heading", { name: "ยังไม่มีการจอง" })).toBeInTheDocument();
    expect(screen.getByText("ลองจองดู")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ดูอีเวนต์" })).toHaveAttribute("href", "/events");
  });

  it("ไม่ส่ง description/action → ไม่แสดง", () => {
    const { container } = render(<EmptyState title="ว่าง" />);
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import { EventCard } from "@/components/event-card";
import { makeEvent } from "@test/fixtures";

describe("<EventCard>", () => {
  it("แสดงชื่อ รายละเอียด สถานที่ และลิงก์ไปหน้ารายละเอียด", () => {
    render(<EventCard event={makeEvent({ id: 7, name: "Rock Fest", location: "Impact Arena" })} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/events/7");
    expect(screen.getByRole("heading", { name: "Rock Fest" })).toBeInTheDocument();
    expect(link).toHaveTextContent("Impact Arena");
    expect(link).toHaveTextContent("ดนตรีแจ๊สริมแม่น้ำ");
  });

  it("ที่นั่งเหลือเยอะ → badge สีเขียว พร้อมจำนวน", () => {
    render(<EventCard event={makeEvent({ totalSeats: 1000, availableSeats: 600 })} />);
    expect(screen.getByText("เหลือ 600")).toHaveClass("bg-green-100");
  });

  it("เหลือ ≤ 10% → badge สีเหลืองเตือนว่าใกล้เต็ม", () => {
    render(<EventCard event={makeEvent({ totalSeats: 100, availableSeats: 10 })} />);
    expect(screen.getByText("เหลือ 10")).toHaveClass("bg-amber-100");
  });

  it("เต็มแล้ว → badge สีแดง", () => {
    render(<EventCard event={makeEvent({ availableSeats: 0 })} />);
    expect(screen.getByText("เต็มแล้ว")).toHaveClass("bg-red-100");
    expect(screen.queryByText(/เหลือ/)).not.toBeInTheDocument();
  });

  it("ตัวเลขหลักพันมี comma", () => {
    render(<EventCard event={makeEvent({ totalSeats: 50000, availableSeats: 12345 })} />);
    expect(screen.getByText("เหลือ 12,345")).toBeInTheDocument();
  });
});

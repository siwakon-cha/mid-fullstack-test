import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingForm } from "@/app/events/[id]/booking-form";
import { bookingEventAction } from "@/app/events/[id]/action";
import type { ActionState } from "@/lib/action-state";
import { deferred } from "@test/deferred";

jest.mock("@/app/events/[id]/action", () => ({ bookingEventAction: jest.fn() }));
const mockBook = jest.mocked(bookingEventAction);

describe("<BookingForm>", () => {
  it("ตัวเลือกจำนวนมีได้ไม่เกิน maxQuantity (ไม่เกิน 4 และไม่เกินที่นั่งที่เหลือ)", () => {
    render(<BookingForm eventId={1} maxQuantity={4} />);
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["1 ที่นั่ง", "2 ที่นั่ง", "3 ที่นั่ง", "4 ที่นั่ง"]);
    expect(screen.getByLabelText("จำนวนที่นั่ง")).toHaveValue("1");
  });

  it("เหลือ 2 ที่ → เลือกได้แค่ 1–2", () => {
    render(<BookingForm eventId={1} maxQuantity={2} />);
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("ส่ง eventId + จำนวนที่เลือกไปให้ action", async () => {
    mockBook.mockResolvedValue({ status: "success", message: "จองสำเร็จ 3 ที่นั่ง" });
    render(<BookingForm eventId={42} maxQuantity={4} />);

    await userEvent.selectOptions(screen.getByLabelText("จำนวนที่นั่ง"), "3");
    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    const [eventId, , fd] = mockBook.mock.calls[0];
    expect(eventId).toBe(42);
    expect(fd.get("quantity")).toBe("3");
  });

  it("ระหว่างรอ → ปุ่มและ select ถูก disable (กันกดจองซ้ำ)", async () => {
    const pending = deferred<ActionState>();
    mockBook.mockReturnValue(pending.promise);
    render(<BookingForm eventId={1} maxQuantity={4} />);

    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    expect(await screen.findByRole("button", { name: "กำลังจอง" })).toBeDisabled();
    expect(screen.getByLabelText("จำนวนที่นั่ง")).toBeDisabled();
    pending.resolve({ status: "success", message: "จองสำเร็จ 1 ที่นั่ง" });
    expect(await screen.findByText(/จองสำเร็จ 1 ที่นั่ง/)).toBeInTheDocument();
  });

  it("สำเร็จ → แสดงข้อความ + ลิงก์ไปการจองของฉัน", async () => {
    mockBook.mockResolvedValue({ status: "success", message: "จองสำเร็จ 2 ที่นั่ง" });
    render(<BookingForm eventId={1} maxQuantity={4} />);
    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    expect(await screen.findByText(/จองสำเร็จ 2 ที่นั่ง/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "การจองของฉัน" })).toHaveAttribute("href", "/my-bookings");
  });

  it("ไม่สำเร็จ (เช่นเกินโควตา) → แสดงข้อความ error จาก backend", async () => {
    mockBook.mockResolvedValue({ status: "error", message: "จองได้สูงสุด 4 ที่ต่ออีเวนต์ (คุณจองไปแล้ว 3 ที่)" });
    render(<BookingForm eventId={1} maxQuantity={4} />);
    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    expect(await screen.findByText("จองได้สูงสุด 4 ที่ต่ออีเวนต์ (คุณจองไปแล้ว 3 ที่)")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "การจองของฉัน" })).not.toBeInTheDocument();
  });
});

// Flow test: real forms and server actions; only the API layer is mocked.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MyBookingsPage from "@/app/(user)/my-bookings/page";
import { cancelBookingAction } from "@/app/(user)/my-bookings/actions";
import { cancelBooking, getMyBookings } from "@/lib/api/booking";
import { requireUser } from "@/lib/api/auth";
import { idleState } from "@/lib/action-state";
import { refresh } from "next/cache";
import { RedirectError } from "@test/next-navigation";
import { apiError, inDays, makeBooking, userFixture } from "@test/fixtures";

jest.mock("@/lib/api/booking", () => ({ getMyBookings: jest.fn(), cancelBooking: jest.fn() }));
jest.mock("@/lib/api/auth", () => ({ requireUser: jest.fn() }));
const mocked = {
  getMyBookings: jest.mocked(getMyBookings),
  cancelBooking: jest.mocked(cancelBooking),
  requireUser: jest.mocked(requireUser),
};

beforeEach(() => mocked.requireUser.mockResolvedValue(userFixture));

const event = (id: number, name: string, startsAt = inDays(7)) => ({ id, name, startsAt, location: "Hall" });

async function renderPage() {
  render(await MyBookingsPage());
}

describe("หน้าการจองของฉัน", () => {
  it("ยังไม่ login → redirect ไป login และไม่ดึงข้อมูล", async () => {
    mocked.requireUser.mockRejectedValue(new RedirectError("/login"));
    await expect(MyBookingsPage()).rejects.toEqual(new RedirectError("/login"));
    expect(mocked.getMyBookings).not.toHaveBeenCalled();
  });

  it("ยังไม่มีการจอง → empty state พร้อมลิงก์ไปดูอีเวนต์", async () => {
    mocked.getMyBookings.mockResolvedValue([]);
    await renderPage();
    expect(screen.getByRole("heading", { name: "ยังไม่มีการจอง" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ดูอีเวนต์ทั้งหมด" })).toHaveAttribute("href", "/events");
  });

  it("แสดงทุกการจองพร้อมสถานะ และมีปุ่มยกเลิกเฉพาะที่ยังยกเลิกได้", async () => {
    mocked.getMyBookings.mockResolvedValue([
      makeBooking({ id: 1, quantity: 2, event: event(11, "Active Show") }),
      makeBooking({ id: 2, status: "cancelled", cancelledAt: inDays(-1), event: event(12, "Cancelled Show") }),
      makeBooking({ id: 3, event: event(13, "Past Show", inDays(-3)) }),
    ]);
    await renderPage();

    const [active, cancelled, past] = screen.getAllByRole("listitem");

    expect(within(active).getByRole("link", { name: "Active Show" })).toHaveAttribute("href", "/events/11");
    expect(within(active).getByText("ยืนยันแล้ว")).toBeInTheDocument();
    expect(within(active).getByText(/2 ที่นั่ง/)).toBeInTheDocument();
    expect(within(active).getByRole("button", { name: "ยกเลิกการจอง" })).toBeInTheDocument();

    expect(within(cancelled).getByText("ยกเลิกแล้ว")).toBeInTheDocument();
    expect(within(cancelled).queryByRole("button")).not.toBeInTheDocument();

    expect(within(past).getByText("จบแล้ว")).toBeInTheDocument();
    expect(within(past).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("ยกเลิกการจอง (dialog + server action ตัวจริง)", () => {
  async function openAndConfirm() {
    mocked.getMyBookings.mockResolvedValue([makeBooking({ id: 77, event: event(1, "Jazz") })]);
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "ยกเลิกการจอง" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "ยืนยันยกเลิก" }));
    return dialog;
  }

  it("ยืนยัน → เรียก API ด้วย booking id และ refresh รายการ", async () => {
    mocked.cancelBooking.mockResolvedValue(makeBooking({ id: 77, status: "cancelled" }));
    await openAndConfirm();

    expect(mocked.cancelBooking).toHaveBeenCalledWith(77);
    expect(refresh).toHaveBeenCalled();
  });

  it("ยกเลิกซ้ำ (เช่นกดจากอีกแท็บ) → dialog แสดงข้อความจาก backend", async () => {
    mocked.cancelBooking.mockRejectedValue(apiError(409, "ALREADY_CANCELLED", "การจองนี้ถูกยกเลิกไปแล้ว"));
    const dialog = await openAndConfirm();

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("การจองนี้ถูกยกเลิกไปแล้ว");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("booking ของคนอื่น (backend ตอบ 404) → แจ้ง error ไม่ใช่ crash", async () => {
    mocked.cancelBooking.mockRejectedValue(apiError(404, "NOT_FOUND", "ไม่พบการจอง"));
    await expect(cancelBookingAction(999, idleState, new FormData())).resolves.toEqual({
      status: "error",
      message: "ไม่พบการจอง",
    });
  });
});

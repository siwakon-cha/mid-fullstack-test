// Flow test: real forms and server actions; only the API layer is mocked.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EventDetailPage from "@/app/events/[id]/page";
import { bookingEventAction } from "@/app/events/[id]/action";
import { getEventById } from "@/lib/api/event";
import { createBooking } from "@/lib/api/booking";
import { getCurrentUser, requireUser } from "@/lib/api/auth";
import { idleState } from "@/lib/action-state";
import { refresh } from "next/cache";
import { NotFoundError, RedirectError } from "@test/next-navigation";
import { apiError, formData, inDays, makeBooking, makeEvent, userFixture } from "@test/fixtures";
import { pageProps } from "@test/page";

jest.mock("@/lib/api/event", () => ({ getEventById: jest.fn() }));
jest.mock("@/lib/api/booking", () => ({ createBooking: jest.fn() }));
jest.mock("@/lib/api/auth", () => ({ getCurrentUser: jest.fn(), requireUser: jest.fn() }));
const mocked = {
  getEventById: jest.mocked(getEventById),
  createBooking: jest.mocked(createBooking),
  getCurrentUser: jest.mocked(getCurrentUser),
  requireUser: jest.mocked(requireUser),
};

async function renderDetail(id = "1") {
  render(await EventDetailPage(pageProps({ params: { id } })));
}

beforeEach(() => {
  mocked.getCurrentUser.mockResolvedValue(userFixture);
  mocked.requireUser.mockResolvedValue(userFixture);
});

describe("หน้ารายละเอียดอีเวนต์", () => {
  it("แสดงชื่อ สถานที่ รายละเอียด และที่นั่งคงเหลือ/ทั้งหมด", async () => {
    mocked.getEventById.mockResolvedValue(
      makeEvent({ name: "Jazz Night", location: "Hall A", description: "บรรยาย", availableSeats: 1234, totalSeats: 5000 }),
    );
    await renderDetail();

    expect(screen.getByRole("heading", { name: "Jazz Night" })).toBeInTheDocument();
    expect(screen.getByText(/Hall A/)).toBeInTheDocument();
    expect(screen.getByText("บรรยาย")).toBeInTheDocument();
    expect(screen.getByText("1,234")).toBeInTheDocument();
    expect(screen.getByText(/\/ 5,000/)).toBeInTheDocument();
  });

  it.each(["abc", "0", "-1", "1.5"])("id ไม่ถูกต้อง (%s) → 404 โดยไม่เรียก API", async (id) => {
    await expect(EventDetailPage(pageProps({ params: { id } }))).rejects.toBeInstanceOf(NotFoundError);
    expect(mocked.getEventById).not.toHaveBeenCalled();
  });

  it("ไม่พบอีเวนต์ → 404", async () => {
    mocked.getEventById.mockResolvedValue(null);
    await expect(EventDetailPage(pageProps({ params: { id: "999" } }))).rejects.toBeInstanceOf(NotFoundError);
  });

  it("ยังไม่ login → ปุ่ม 'เข้าสู่ระบบเพื่อจอง' แทนฟอร์ม", async () => {
    mocked.getEventById.mockResolvedValue(makeEvent());
    mocked.getCurrentUser.mockResolvedValue(null);
    await renderDetail();

    expect(screen.getByRole("link", { name: "เข้าสู่ระบบเพื่อจอง" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: "จองที่นั่ง" })).not.toBeInTheDocument();
  });

  it("ที่นั่งเต็ม → แจ้งเต็ม ไม่มีฟอร์มจอง", async () => {
    mocked.getEventById.mockResolvedValue(makeEvent({ availableSeats: 0 }));
    await renderDetail();
    expect(screen.getByText("ที่นั่งเต็มแล้ว")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "จองที่นั่ง" })).not.toBeInTheDocument();
  });

  it("อีเวนต์เริ่มไปแล้ว → จองไม่ได้", async () => {
    mocked.getEventById.mockResolvedValue(makeEvent({ startsAt: inDays(-1), endsAt: inDays(1) }));
    await renderDetail();
    expect(screen.getByText("อีเวนต์นี้เริ่มไปแล้ว")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "จองที่นั่ง" })).not.toBeInTheDocument();
  });

  it.each([
    [60, 4],
    [3, 3],
    [1, 1],
  ])("เหลือ %i ที่ → เลือกได้สูงสุด %i", async (available, max) => {
    mocked.getEventById.mockResolvedValue(makeEvent({ availableSeats: available }));
    await renderDetail();
    expect(screen.getAllByRole("option")).toHaveLength(max);
  });
});

describe("จองที่นั่ง (ฟอร์ม + server action ตัวจริง)", () => {
  it("เลือก 3 ที่แล้วกดจอง → เรียก API, refresh ข้อมูลหน้า และแจ้งสำเร็จ", async () => {
    mocked.getEventById.mockResolvedValue(makeEvent({ id: 9 }));
    mocked.createBooking.mockResolvedValue(makeBooking({ quantity: 3 }));
    await renderDetail("9");

    await userEvent.selectOptions(screen.getByLabelText("จำนวนที่นั่ง"), "3");
    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    expect(await screen.findByText(/จองสำเร็จ 3 ที่นั่ง/)).toBeInTheDocument();
    expect(mocked.createBooking).toHaveBeenCalledWith(9, { quantity: 3 });
    expect(refresh).toHaveBeenCalled();
  });

  it.each([
    ["BOOKING_LIMIT_EXCEEDED", "จองได้สูงสุด 4 ที่ต่ออีเวนต์ (คุณจองไปแล้ว 3 ที่)"],
    ["SOLD_OUT", "ที่นั่งไม่พอ"],
    ["EVENT_STARTED", "อีเวนต์เริ่มไปแล้ว"],
  ])("backend ปฏิเสธ (%s) → แสดงข้อความ และไม่ refresh", async (code, message) => {
    mocked.getEventById.mockResolvedValue(makeEvent());
    mocked.createBooking.mockRejectedValue(apiError(409, code, message));
    await renderDetail();

    await userEvent.click(screen.getByRole("button", { name: "จองที่นั่ง" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it.each(["0", "5", "1.5", "abc", ""])("action ตรวจจำนวนซ้ำฝั่ง server: quantity=%j → error ไม่เรียก API", async (q) => {
    const state = await bookingEventAction(1, idleState, formData({ quantity: q }));
    expect(state.status).toBe("error");
    expect(mocked.createBooking).not.toHaveBeenCalled();
  });

  it("session หมดอายุระหว่างอยู่หน้า → action redirect ไป login", async () => {
    mocked.requireUser.mockRejectedValue(new RedirectError("/login"));
    await expect(bookingEventAction(1, idleState, formData({ quantity: "1" }))).rejects.toEqual(new RedirectError("/login"));
    expect(mocked.createBooking).not.toHaveBeenCalled();
  });
});

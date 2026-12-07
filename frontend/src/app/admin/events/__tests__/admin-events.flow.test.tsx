// Flow test: real forms and server actions; only the API layer is mocked.
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminEventsPage from "@/app/admin/events/page";
import NewEventPage from "@/app/admin/events/new/page";
import EditEventPage from "@/app/admin/events/[id]/edit/page";
import { createEventAction, deleteEventAction, updateEventAction } from "@/app/admin/events/actions";
import { createEvent, deleteEvent, getEventById, getEvents, updateEvent } from "@/lib/api/event";
import { requireAdmin } from "@/lib/api/auth";
import { idleState } from "@/lib/action-state";
import { refresh } from "next/cache";
import { NotFoundError, RedirectError } from "@test/next-navigation";
import { adminFixture, apiError, formData, makeEvent } from "@test/fixtures";
import { pageProps } from "@test/page";

jest.mock("@/lib/api/event", () => ({
  getEvents: jest.fn(),
  getEventById: jest.fn(),
  createEvent: jest.fn(),
  updateEvent: jest.fn(),
  deleteEvent: jest.fn(),
}));
jest.mock("@/lib/api/auth", () => ({ requireAdmin: jest.fn() }));
const mocked = {
  getEvents: jest.mocked(getEvents),
  getEventById: jest.mocked(getEventById),
  createEvent: jest.mocked(createEvent),
  updateEvent: jest.mocked(updateEvent),
  deleteEvent: jest.mocked(deleteEvent),
  requireAdmin: jest.mocked(requireAdmin),
};

beforeEach(() => mocked.requireAdmin.mockResolvedValue(adminFixture));

const validForm = {
  name: "New Show",
  description: "",
  location: "Hall",
  startsAt: "2027-01-31T19:00",
  endsAt: "2027-01-31T22:00",
  totalSeats: "100",
};

describe("สิทธิ์ admin", () => {
  const userIsNotAdmin = () => mocked.requireAdmin.mockRejectedValue(new RedirectError("/events"));

  it("user ทั่วไปเปิดหน้า admin → redirect และไม่ดึงข้อมูล", async () => {
    userIsNotAdmin();
    await expect(AdminEventsPage(pageProps())).rejects.toEqual(new RedirectError("/events"));
    await expect(NewEventPage()).rejects.toEqual(new RedirectError("/events"));
    expect(mocked.getEvents).not.toHaveBeenCalled();
  });

  it("user ทั่วไปเรียก action ตรงๆ (ข้ามหน้า UI) → ถูกปฏิเสธก่อนถึง API", async () => {
    userIsNotAdmin();
    await expect(createEventAction(idleState, formData(validForm))).rejects.toBeInstanceOf(RedirectError);
    await expect(updateEventAction(1, idleState, formData(validForm))).rejects.toBeInstanceOf(RedirectError);
    await expect(deleteEventAction(1, idleState, new FormData())).rejects.toBeInstanceOf(RedirectError);
    expect(mocked.createEvent).not.toHaveBeenCalled();
    expect(mocked.updateEvent).not.toHaveBeenCalled();
    expect(mocked.deleteEvent).not.toHaveBeenCalled();
  });
});

describe("หน้ารายการ (admin)", () => {
  it("ตารางแสดง ชื่อ / จองแล้ว / ทั้งหมด พร้อมปุ่มแก้ไขและลบ", async () => {
    mocked.getEvents.mockResolvedValue({
      items: [makeEvent({ id: 3, name: "Jazz", totalSeats: 1000, availableSeats: 250 })],
      nextCursor: null,
    });
    render(await AdminEventsPage(pageProps()));

    expect(mocked.getEvents).toHaveBeenCalledWith({ limit: 20, cursor: undefined });
    const row = screen.getAllByRole("row")[1];
    expect(within(row).getByRole("link", { name: "Jazz" })).toHaveAttribute("href", "/events/3");
    expect(row).toHaveTextContent("750 / 1,000");
    expect(within(row).getByRole("link", { name: "แก้ไข" })).toHaveAttribute("href", "/admin/events/3/edit");
    expect(within(row).getByRole("button", { name: "ลบ" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+ สร้างอีเวนต์" })).toHaveAttribute("href", "/admin/events/new");
  });

  it("มีหน้าถัดไป → ลิงก์พา cursor (encode แล้ว)", async () => {
    mocked.getEvents.mockResolvedValue({ items: [makeEvent()], nextCursor: "a+b/c=" });
    render(await AdminEventsPage(pageProps({ searchParams: { cursor: "prev" } })));

    expect(mocked.getEvents).toHaveBeenCalledWith({ limit: 20, cursor: "prev" });
    expect(screen.getByRole("link", { name: "ถัดไป →" })).toHaveAttribute("href", "/admin/events?cursor=a%2Bb%2Fc%3D");
    expect(screen.getByRole("link", { name: "← กลับหน้าแรก" })).toHaveAttribute("href", "/admin/events");
  });
});

describe("สร้างอีเวนต์", () => {
  it("ข้อมูลถูกต้อง → ส่งเวลาเป็น ISO (UTC) ไป API แล้วกลับหน้ารายการ", async () => {
    mocked.createEvent.mockResolvedValue(makeEvent());
    await expect(createEventAction(idleState, formData(validForm))).rejects.toEqual(new RedirectError("/admin/events"));
    expect(mocked.createEvent).toHaveBeenCalledWith({
      name: "New Show",
      description: "",
      location: "Hall",
      startsAt: "2027-01-31T12:00:00.000Z",
      endsAt: "2027-01-31T15:00:00.000Z",
      totalSeats: 100,
    });
  });

  it("กรอกเวลาสิ้นสุดก่อนเวลาเริ่มในฟอร์ม → เห็น error ใต้ช่อง ไม่เรียก API", async () => {
    render(await NewEventPage());

    await userEvent.type(screen.getByLabelText("ชื่ออีเวนต์"), "Show");
    await userEvent.type(screen.getByLabelText("สถานที่"), "Hall");
    fireEvent.change(screen.getByLabelText("เริ่ม (เวลาไทย)"), { target: { value: "2027-01-31T19:00" } });
    fireEvent.change(screen.getByLabelText("สิ้นสุด (เวลาไทย)"), { target: { value: "2027-01-31T18:00" } });
    await userEvent.type(screen.getByLabelText("จำนวนที่นั่งทั้งหมด"), "50");
    await userEvent.click(screen.getByRole("button", { name: "สร้างอีเวนต์" }));

    expect(await screen.findByLabelText("สิ้นสุด (เวลาไทย)")).toHaveAccessibleDescription("เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
    expect(mocked.createEvent).not.toHaveBeenCalled();
  });

  it("backend ตอบ validation error → ส่ง error ราย field กลับไปที่ฟอร์ม", async () => {
    mocked.createEvent.mockRejectedValue(
      apiError(400, "VALIDATION_ERROR", "ข้อมูลไม่ถูกต้อง", { startsAt: "เวลาเริ่มต้องเป็นอนาคต" }),
    );
    await expect(createEventAction(idleState, formData(validForm))).resolves.toEqual({
      status: "error",
      message: "ข้อมูลไม่ถูกต้อง",
      fieldErrors: { startsAt: "เวลาเริ่มต้องเป็นอนาคต" },
    });
  });
});

describe("แก้ไขอีเวนต์", () => {
  it("เปิดหน้าแก้ไข → ฟอร์มมีค่าเดิม", async () => {
    mocked.getEventById.mockResolvedValue(makeEvent({ id: 4, name: "Old name", totalSeats: 25 }));
    render(await EditEventPage(pageProps({ params: { id: "4" } })));

    expect(screen.getByRole("heading", { name: "แก้ไข: Old name" })).toBeInTheDocument();
    expect(screen.getByLabelText("ชื่ออีเวนต์")).toHaveValue("Old name");
    expect(screen.getByLabelText("จำนวนที่นั่งทั้งหมด")).toHaveValue(25);
  });

  it("id ไม่มีอยู่ / ผิดรูปแบบ → 404", async () => {
    mocked.getEventById.mockResolvedValue(null);
    await expect(EditEventPage(pageProps({ params: { id: "999" } }))).rejects.toBeInstanceOf(NotFoundError);
    await expect(EditEventPage(pageProps({ params: { id: "abc" } }))).rejects.toBeInstanceOf(NotFoundError);
  });

  it("บันทึกสำเร็จ → เรียก API ด้วย id ที่ผูกไว้ แล้วกลับหน้ารายการ", async () => {
    mocked.updateEvent.mockResolvedValue(makeEvent());
    await expect(updateEventAction(4, idleState, formData({ ...validForm, totalSeats: "30" }))).rejects.toEqual(
      new RedirectError("/admin/events"),
    );
    expect(mocked.updateEvent).toHaveBeenCalledWith(4, expect.objectContaining({ totalSeats: 30 }));
  });

  it("ลดที่นั่งต่ำกว่าที่จองไปแล้ว → แสดงข้อความจาก backend", async () => {
    mocked.updateEvent.mockRejectedValue(apiError(409, "SEATS_BELOW_BOOKED", "จำนวนที่นั่งต้องไม่น้อยกว่าที่จองไปแล้ว (40)"));
    await expect(updateEventAction(4, idleState, formData({ ...validForm, totalSeats: "10" }))).resolves.toMatchObject({
      status: "error",
      message: "จำนวนที่นั่งต้องไม่น้อยกว่าที่จองไปแล้ว (40)",
    });
  });
});

describe("ลบอีเวนต์", () => {
  it("กดลบ → ยืนยันใน dialog → เรียก API แล้ว refresh ตาราง", async () => {
    mocked.getEvents.mockResolvedValue({ items: [makeEvent({ id: 8, name: "To delete" })], nextCursor: null });
    mocked.deleteEvent.mockResolvedValue();
    render(await AdminEventsPage(pageProps()));

    await userEvent.click(screen.getByRole("button", { name: "ลบ" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "ลบอีเวนต์" }));

    expect(mocked.deleteEvent).toHaveBeenCalledWith(8);
    expect(refresh).toHaveBeenCalled();
  });

  it("อีเวนต์ที่มีคนจองแล้ว → ลบไม่ได้ แจ้งใน dialog", async () => {
    mocked.getEvents.mockResolvedValue({ items: [makeEvent({ id: 8 })], nextCursor: null });
    mocked.deleteEvent.mockRejectedValue(apiError(409, "EVENT_HAS_BOOKINGS", "ไม่สามารถลบอีเวนต์ที่มีการจองแล้ว"));
    render(await AdminEventsPage(pageProps()));

    await userEvent.click(screen.getByRole("button", { name: "ลบ" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "ลบอีเวนต์" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("ไม่สามารถลบอีเวนต์ที่มีการจองแล้ว");
    expect(refresh).not.toHaveBeenCalled();
  });
});

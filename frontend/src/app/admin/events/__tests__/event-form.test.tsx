import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EventForm } from "@/app/admin/events/event-form";
import type { ActionState } from "@/lib/action-state";
import { makeEvent } from "@test/fixtures";

const action = jest.fn<Promise<ActionState>, [ActionState, FormData]>();

describe("<EventForm>", () => {
  it("โหมดสร้าง → ช่องว่างทั้งหมด", () => {
    render(<EventForm action={action} submitLabel="สร้างอีเวนต์" />);
    expect(screen.getByLabelText("ชื่ออีเวนต์")).toHaveValue("");
    expect(screen.getByLabelText("จำนวนที่นั่งทั้งหมด")).toHaveValue(null);
    expect(screen.getByRole("button", { name: "สร้างอีเวนต์" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ยกเลิก" })).toHaveAttribute("href", "/admin/events");
  });

  it("โหมดแก้ไข → เติมค่าเดิม และแปลงเวลาเป็นเวลาไทยสำหรับ datetime-local", () => {
    const event = makeEvent({
      name: "Jazz",
      description: "desc",
      location: "Hall",
      startsAt: "2027-01-10T12:00:00Z",
      endsAt: "2027-01-10T15:30:00Z",
      totalSeats: 250,
    });
    render(<EventForm action={action} event={event} submitLabel="บันทึกการแก้ไข" />);

    expect(screen.getByLabelText("ชื่ออีเวนต์")).toHaveValue("Jazz");
    expect(screen.getByLabelText("รายละเอียด")).toHaveValue("desc");
    expect(screen.getByLabelText("สถานที่")).toHaveValue("Hall");
    expect(screen.getByLabelText("เริ่ม (เวลาไทย)")).toHaveValue("2027-01-10T19:00");
    expect(screen.getByLabelText("สิ้นสุด (เวลาไทย)")).toHaveValue("2027-01-10T22:30");
    expect(screen.getByLabelText("จำนวนที่นั่งทั้งหมด")).toHaveValue(250);
  });

  it("กดบันทึก → ส่งค่าทั้งฟอร์มให้ action", async () => {
    action.mockResolvedValue({ status: "idle" });
    render(<EventForm action={action} event={makeEvent({ name: "Old" })} submitLabel="บันทึก" />);

    const name = screen.getByLabelText("ชื่ออีเวนต์");
    await userEvent.clear(name);
    await userEvent.type(name, "New name");
    await userEvent.click(screen.getByRole("button", { name: "บันทึก" }));

    const fd = action.mock.calls[0][1];
    expect(fd.get("name")).toBe("New name");
    expect(fd.get("totalSeats")).toBe("100");
  });

  it("error จาก server → แสดงกล่องสรุป + error ใต้แต่ละช่อง", async () => {
    action.mockResolvedValue({
      status: "error",
      message: "กรุณาตรวจสอบข้อมูล",
      fieldErrors: { endsAt: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม", description: "รายละเอียดยาวเกิน 5,000 ตัวอักษร" },
    });
    render(<EventForm action={action} event={makeEvent()} submitLabel="บันทึก" />);
    await userEvent.click(screen.getByRole("button", { name: "บันทึก" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("กรุณาตรวจสอบข้อมูล");
    expect(screen.getByLabelText("สิ้นสุด (เวลาไทย)")).toHaveAccessibleDescription("เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
    expect(screen.getByText("รายละเอียดยาวเกิน 5,000 ตัวอักษร")).toBeInTheDocument();
  });
});

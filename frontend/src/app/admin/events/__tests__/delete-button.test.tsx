import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteButton } from "@/app/admin/events/delete-button";
import { deleteEventAction } from "@/app/admin/events/actions";

jest.mock("@/app/admin/events/actions", () => ({ deleteEventAction: jest.fn() }));
const mockDelete = jest.mocked(deleteEventAction);

async function openDialog() {
  render(<DeleteButton eventId={5} eventName="Rock Fest" />);
  await userEvent.click(screen.getByRole("button", { name: "ลบ" }));
  return screen.getByRole("dialog");
}

describe("<DeleteButton>", () => {
  it("เปิด dialog ยืนยันพร้อมชื่ออีเวนต์ และเตือนว่าย้อนกลับไม่ได้", async () => {
    const dialog = await openDialog();
    expect(dialog).toHaveAccessibleName("ยืนยันการลบอีเวนต์");
    expect(dialog).toHaveTextContent("“Rock Fest”");
    expect(dialog).toHaveTextContent("ย้อนกลับไม่ได้");
  });

  it("กดยกเลิก → ไม่ลบ", async () => {
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "ยกเลิก" }));
    expect(mockDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ยืนยัน → เรียก action ด้วย eventId", async () => {
    mockDelete.mockResolvedValue({ status: "success", message: "ลบอีเวนต์แล้ว" });
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "ลบอีเวนต์" }));
    expect(mockDelete.mock.calls[0][0]).toBe(5);
  });

  it("ลบไม่ได้เพราะมีคนจองแล้ว → แสดง error ใน dialog (ไม่ใช่ในปุ่ม)", async () => {
    mockDelete.mockResolvedValue({ status: "error", message: "ไม่สามารถลบอีเวนต์ที่มีการจองแล้ว" });
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "ลบอีเวนต์" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("ไม่สามารถลบอีเวนต์ที่มีการจองแล้ว");
    expect(dialog).toHaveAccessibleName("ลบอีเวนต์ไม่สำเร็จ");
  });
});

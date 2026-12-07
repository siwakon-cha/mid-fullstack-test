import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CancelButton } from "@/app/(user)/my-bookings/cancel-button";
import { cancelBookingAction } from "@/app/(user)/my-bookings/actions";
import type { ActionState } from "@/lib/action-state";
import { deferred } from "@test/deferred";

jest.mock("@/app/(user)/my-bookings/actions", () => ({ cancelBookingAction: jest.fn() }));
const mockCancel = jest.mocked(cancelBookingAction);

const openDialog = async () => {
  render(<CancelButton bookingId={10} eventName="Jazz Night" />);
  await userEvent.click(screen.getByRole("button", { name: "ยกเลิกการจอง" }));
  return screen.getByRole("dialog", { name: "ยืนยันการยกเลิกการจอง" });
};

describe("<CancelButton>", () => {
  it("กดยกเลิก → ยังไม่ยกเลิกทันที แต่เปิด dialog ยืนยันพร้อมชื่ออีเวนต์", async () => {
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent("“Jazz Night”");
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("กด 'ไม่ยกเลิก' → ปิด dialog โดยไม่เรียก action", async () => {
    await openDialog();
    await userEvent.click(screen.getByRole("button", { name: "ไม่ยกเลิก" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockCancel).not.toHaveBeenCalled();
  });

  it("ยืนยัน → เรียก action ด้วย bookingId, ระหว่างรอปิด dialog ไม่ได้", async () => {
    const pending = deferred<ActionState>();
    mockCancel.mockReturnValue(pending.promise);
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "ยืนยันยกเลิก" }));

    expect(mockCancel.mock.calls[0][0]).toBe(10);
    expect(await within(dialog).findByRole("button", { name: "กำลังยกเลิก..." })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "ไม่ยกเลิก" })).toBeDisabled();
    await act(async () => pending.resolve({ status: "success", message: "ยกเลิกการจองแล้ว" }));
    expect(within(dialog).getByRole("button", { name: "ยืนยันยกเลิก" })).toBeEnabled();
  });

  it("ล้มเหลว → dialog เปลี่ยนเป็นแจ้ง error และมีปุ่มปิด", async () => {
    mockCancel.mockResolvedValue({ status: "error", message: "การจองนี้ถูกยกเลิกไปแล้ว" });
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "ยืนยันยกเลิก" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("การจองนี้ถูกยกเลิกไปแล้ว");
    expect(dialog).toHaveAccessibleName("ยกเลิกการจองไม่สำเร็จ");
    await userEvent.click(within(dialog).getByRole("button", { name: "ปิด" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("เปิดใหม่หลัง error → เริ่มจากหน้ายืนยัน (state ถูกรีเซ็ต)", async () => {
    mockCancel.mockResolvedValue({ status: "error", message: "ผิดพลาด" });
    let dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "ยืนยันยกเลิก" }));
    await userEvent.click(await within(dialog).findByRole("button", { name: "ปิด" }));

    await userEvent.click(screen.getByRole("button", { name: "ยกเลิกการจอง" }));
    dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAccessibleName("ยืนยันการยกเลิกการจอง");
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "@/components/ui/dialog";

function setup(props: Partial<React.ComponentProps<typeof Dialog>> = {}) {
  const onClose = jest.fn();
  render(
    <Dialog open onClose={onClose} labelledBy="t" {...props}>
      <h2 id="t">ยืนยัน</h2>
      <button>ตกลง</button>
    </Dialog>,
  );
  const dialog = screen.getByRole("dialog", { name: "ยืนยัน" });
  return { dialog, onClose };
}

describe("<Dialog>", () => {
  it("open → เปิดแบบ modal และอ้างชื่อจากหัวข้อ (aria-labelledby)", () => {
    const { dialog } = setup();
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAttribute("aria-labelledby", "t");
  });

  it("กด Esc (event cancel) → เรียก onClose", () => {
    const { dialog, onClose } = setup();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("คลิกพื้นหลัง (ตัว <dialog> เอง) → ปิด / คลิกเนื้อหาข้างใน → ไม่ปิด", () => {
    const { dialog, onClose } = setup();
    fireEvent.click(screen.getByRole("button", { name: "ตกลง" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("dismissible=false (ระหว่างรอ server) → Esc/คลิกพื้นหลังปิดไม่ได้", () => {
    const { dialog, onClose } = setup({ dismissible: false });
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(dialog, cancel);
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
    expect(cancel.defaultPrevented).toBe(true);
  });

  it("open เปลี่ยนเป็น false → ปิด dialog", () => {
    const onClose = jest.fn();
    const { rerender, container } = render(<Dialog open onClose={onClose}>x</Dialog>);
    const dialog = container.querySelector("dialog")!;
    expect(dialog).toHaveAttribute("open");
    rerender(<Dialog open={false} onClose={onClose}>x</Dialog>);
    expect(dialog).not.toHaveAttribute("open");
  });
});

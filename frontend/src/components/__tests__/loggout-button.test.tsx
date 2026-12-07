import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LogoutButton } from "@/components/loggout-button";

describe("<LogoutButton>", () => {
  it("ปกติแสดง 'ออกจากระบบ'", () => {
    render(
      <form>
        <LogoutButton />
      </form>,
    );
    expect(screen.getByRole("button", { name: "ออกจากระบบ" })).toBeEnabled();
  });

  it("ระหว่างส่งฟอร์ม → แสดงสถานะกำลังออกและกดซ้ำไม่ได้ (useFormStatus)", async () => {
    let finish!: () => void;
    const action = jest.fn(() => new Promise<void>((r) => (finish = r)));
    render(
      <form action={action}>
        <LogoutButton />
      </form>,
    );

    await userEvent.click(screen.getByRole("button"));

    const button = await screen.findByRole("button", { name: "กำลังออกจากระบบ" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(action).toHaveBeenCalledTimes(1);
    // Finish the action inside act() so React flushes the update.
    await act(async () => finish());
    expect(screen.getByRole("button", { name: "ออกจากระบบ" })).toBeEnabled();
  });
});

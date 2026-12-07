import { safeRedirectPath } from "@/lib/safe-redirect";

// Prevents open redirects via ?next= after login.
describe("safeRedirectPath", () => {
  it.each([
    ["/my-bookings", "/my-bookings"],
    ["/events?q=jazz", "/events?q=jazz"],
    ["/admin/events/3/edit", "/admin/events/3/edit"],
  ])("อนุญาต path ภายในเว็บ: %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "events",
    "",
  ])("ปฏิเสธ %j → กลับ fallback", (input) => {
    expect(safeRedirectPath(input)).toBe("/events");
  });

  it("ค่าที่ไม่ใช่ string (เช่น null จาก formData.get) → fallback", () => {
    expect(safeRedirectPath(null)).toBe("/events");
    expect(safeRedirectPath(undefined, "/home")).toBe("/home");
  });
});

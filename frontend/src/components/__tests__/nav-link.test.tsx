import { render, screen } from "@testing-library/react";
import { isActivePath, NavLink } from "@/components/nav-link";
import { setPathname } from "@test/next-navigation";

describe("isActivePath", () => {
  it.each([
    ["/events", "/events", true],
    ["/events/5", "/events", true],
    ["/admin/events", "/events", false],
    ["/events-old", "/events", false],
    ["/admin/events/3/edit", "/admin/events", true],
    ["/my-bookings", "/events", false],
  ])("pathname %s, href %s → %s", (pathname, href, expected) => {
    expect(isActivePath(pathname, href)).toBe(expected);
  });
});

describe("<NavLink>", () => {
  it("อยู่หน้านั้น → aria-current=page และไฮไลต์", () => {
    setPathname("/events/3");
    render(<NavLink href="/events">อีเวนต์</NavLink>);
    const link = screen.getByRole("link", { name: "อีเวนต์" });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(link).toHaveClass("bg-indigo-50");
  });

  it("ไม่ได้อยู่หน้านั้น → ไม่ไฮไลต์", () => {
    setPathname("/my-bookings");
    render(<NavLink href="/events">อีเวนต์</NavLink>);
    const link = screen.getByRole("link", { name: "อีเวนต์" });
    expect(link).not.toHaveAttribute("aria-current");
    expect(link).not.toHaveClass("bg-indigo-50");
  });
});

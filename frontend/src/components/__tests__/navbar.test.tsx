import { render, screen } from "@testing-library/react";
import { Navbar, NavbarSkeleton } from "@/components/navbar";
import { getCurrentUser } from "@/lib/api/auth";
import { adminFixture, userFixture } from "@test/fixtures";

jest.mock("@/lib/api/auth", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/app/(auth)/actions", () => ({ logoutAction: jest.fn() }));
const mockGetCurrentUser = jest.mocked(getCurrentUser);

// Async Server Component: await it to get JSX, then render.
async function renderNavbar() {
  render(await Navbar());
}

describe("<Navbar>", () => {
  it("ยังไม่ login → เห็นเข้าสู่ระบบ/สมัครสมาชิก ไม่เห็นเมนูที่ต้อง login", async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    await renderNavbar();

    expect(screen.getByRole("link", { name: "เข้าสู่ระบบ" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "สมัครสมาชิก" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("link", { name: "การจองของฉัน" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "ออกจากระบบ" })).not.toBeInTheDocument();
  });

  it("user ทั่วไป → เห็นการจองของฉัน + ออกจากระบบ แต่ไม่เห็นเมนู admin", async () => {
    mockGetCurrentUser.mockResolvedValue(userFixture);
    await renderNavbar();

    expect(screen.getByRole("link", { name: "การจองของฉัน" })).toHaveAttribute("href", "/my-bookings");
    expect(screen.getByText(/สวัสดี, Somchai/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ออกจากระบบ" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "จัดการอีเวนต์" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "เข้าสู่ระบบ" })).not.toBeInTheDocument();
  });

  it("admin → เห็นเมนูจัดการอีเวนต์", async () => {
    mockGetCurrentUser.mockResolvedValue(adminFixture);
    await renderNavbar();
    expect(screen.getByRole("link", { name: "จัดการอีเวนต์" })).toHaveAttribute("href", "/admin/events");
  });

  it("NavbarSkeleton (ระหว่างรอโหลด user) แสดงโลโก้", () => {
    render(<NavbarSkeleton />);
    expect(screen.getByText(/TicketHub/)).toBeInTheDocument();
  });
});

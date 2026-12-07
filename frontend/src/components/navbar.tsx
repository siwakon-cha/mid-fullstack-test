import Link from "next/link";
import { getCurrentUser } from "@/lib/api/auth";
import { Skeleton } from "@/components/ui/skeleton";
import { NavLink } from "./nav-link";
import { logoutAction } from "@/app/(auth)/actions";
import { LogoutButton } from "./loggout-button";

export async function Navbar() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-gray-200 bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/events" className="text-lg font-bold text-indigo-600">
          🎟️ Ticket Booking
        </Link>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <NavLink href="/events">อีเวนต์</NavLink>

          {user ? (
            <>
              <NavLink href="/my-bookings">การจองของฉัน</NavLink>

              {user.role === "admin" && (
                <NavLink href="/admin/events">จัดการอีเวนต์</NavLink>
              )}

              {/* mobile size */}
              <span className="hidden text-gray-500 sm:inline">
                สวัสดี, {user.firstName}
              </span>

              <form action={logoutAction}>
                <LogoutButton />
              </form>
            </>
          ) : (
            <>
              <NavLink href="/login">เข้าสู่ระบบ</NavLink>
              <NavLink href="/register">สมัครสมาชิก</NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

// navbar skeleton
export function NavbarSkeleton() {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <span className="text-lg font-bold text-indigo-600">🎟️ TicketHub</span>
        <Skeleton className="h-5 w-40" />
      </div>
    </header>
  );
}

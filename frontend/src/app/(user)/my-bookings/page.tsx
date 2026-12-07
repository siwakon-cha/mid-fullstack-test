import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/api/auth";
import { getMyBookings } from "@/lib/api/booking";
import { formatDateTime } from "@/lib/format";
import { EmptyState } from "@/components/ui/empty-state";
import { CancelButton } from "./cancel-button";
import type { Booking } from "@/types/api";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "การจองของฉัน" };

function StatusBadge({
  booking,
  isPast,
}: {
  booking: Booking;
  isPast: boolean;
}) {
  if (booking.status === "cancelled") {
    return <Badge tone="red">ยกเลิกแล้ว</Badge>;
  }
  if (isPast) {
    return <Badge tone="blue">จบแล้ว</Badge>;
  }
  return <Badge tone="green">ยืนยันแล้ว</Badge>;
}

export default async function MyBookingsPage() {
  await requireUser(); // check login if not redirect to login page.
  const bookings = await getMyBookings();
  const now = new Date();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">การจองของฉัน</h1>

      {bookings.length === 0 ? (
        <EmptyState
          title="ยังไม่มีการจอง"
          description="เลือกอีเวนต์ที่สนใจแล้วจองได้เลย"
          action={
            <Link
              href="/events"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              ดูอีเวนต์ทั้งหมด
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {bookings.map((booking) => {
            const isPast = new Date(booking.event.startsAt) < now;
            const canCancel = booking.status === "active" && !isPast;

            return (
              <li
                key={booking.id}
                className={`flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between ${
                  booking.status === "cancelled" ? "opacity-60" : ""
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/events/${booking.event.id}`}
                      className="font-semibold hover:text-indigo-600"
                    >
                      {booking.event.name}
                    </Link>
                    <StatusBadge booking={booking} isPast={isPast} />
                  </div>
                  <p className="text-sm text-gray-600">
                    📅 {formatDateTime(booking.event.startsAt)} · 📍{" "}
                    {booking.event.location}
                  </p>
                  <p className="text-sm text-gray-500">
                    🎫 {booking.quantity} ที่นั่ง · จองเมื่อ{" "}
                    {formatDateTime(booking.createdAt)}
                  </p>
                </div>

                {canCancel && (
                  <CancelButton
                    bookingId={booking.id}
                    eventName={booking.event.name}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

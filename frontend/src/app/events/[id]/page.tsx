import Link from "next/link";
import { notFound } from "next/navigation";
import { getEventById } from "@/lib/api/event";
import { getCurrentUser } from "@/lib/api/auth";
import { formatDateTime } from "@/lib/format";
import { BookingForm } from "./booking-form";
import { buttonStyles } from "@/components/ui/button";

export default async function EventDetailPage({
  params,
}: PageProps<"/events/[id]">) {
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId) || eventId <= 0) notFound(); // /events/abc → 404

  const [event, user] = await Promise.all([
    getEventById(eventId),
    getCurrentUser(),
  ]);
  if (!event) notFound();

  const isSoldOut = event.availableSeats === 0;
  const hasStarted = new Date(event.startsAt) < new Date();
  const bookedSeats = event.totalSeats - event.availableSeats;

  return (
    <div className="space-y-6 md:p-10 p-5">
      <Link
        href="/events"
        className="text-sm text-indigo-600 hover:bg-indigo-100 bg-indigo-50 rounded-xl border border-indigo-100 p-2"
      >
        กลับหน้ารายการอีเวนต์
      </Link>

      <div className="grid gap-6 lg:grid-cols-3 pt-5">
        <article className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 lg:col-span-2">
          <h1 className="text-2xl font-bold">{event.name}</h1>
          <div className="space-y-1 text-sm text-gray-600">
            <p>
              📅 {formatDateTime(event.startsAt)} –{" "}
              {formatDateTime(event.endsAt)}
            </p>
            <p>📍 {event.location}</p>
          </div>
          <p className="whitespace-pre-line text-gray-700">
            {event.description}
          </p>
        </article>

        <aside className="h-fit space-y-4 rounded-xl border border-gray-200 bg-white p-6">
          <div>
            <p className="text-sm text-gray-500">ที่นั่งคงเหลือ</p>
            <p className="text-3xl font-bold">
              {event.availableSeats.toLocaleString()}
              <span className="text-base font-normal text-gray-400">
                {" "}
                / {event.totalSeats.toLocaleString()}
              </span>
            </p>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full bg-indigo-500"
                style={{ width: `${(bookedSeats / event.totalSeats) * 100}%` }}
              />
            </div>
          </div>

          {hasStarted ? (
            <p className="rounded-lg bg-gray-100 p-3 text-center text-sm text-gray-600">
              อีเวนต์นี้เริ่มไปแล้ว
            </p>
          ) : isSoldOut ? (
            <p className="rounded-lg bg-red-50 p-3 text-center text-sm font-medium text-red-700">
              ที่นั่งเต็มแล้ว
            </p>
          ) : !user ? (
            <Link
              href="/login"
              className={buttonStyles({ className: "w-full" })}
            >
              เข้าสู่ระบบเพื่อจอง
            </Link>
          ) : (
            <BookingForm
              eventId={event.id}
              maxQuantity={Math.min(4, event.availableSeats)}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

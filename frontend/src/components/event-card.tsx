import Link from "next/link";
import type { Event } from "@/types/api";
import { formatDateTime } from "@/lib/format";
import { Badge } from "./ui/badge";

function SeatBadge({ available, total }: { available: number; total: number }) {
  if (available === 0) {
    return (
      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
        เต็มแล้ว
      </span>
    );
  }
  const isLow = available / total <= 0.1;
  return (
    <Badge tone={isLow ? "amber" : "green"}>
      เหลือ {available.toLocaleString()}
    </Badge>
  );
}

export function EventCard({ event }: { event: Event }) {
  return (
    <Link
      href={`/events/${event.id}`}
      className="flex h-full flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-semibold leading-snug">{event.name}</h2>
        <SeatBadge available={event.availableSeats} total={event.totalSeats} />
      </div>
      <p className="line-clamp-2 text-sm text-gray-600">{event.description}</p>
      <div className="mt-auto space-y-1 text-sm text-gray-500">
        <p>📅 {formatDateTime(event.startsAt)}</p>
        <p>📍 {event.location}</p>
      </div>
    </Link>
  );
}

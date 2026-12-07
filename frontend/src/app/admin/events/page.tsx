import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/api/auth";
import { getEvents } from "@/lib/api/event";
import { formatDateTime } from "@/lib/format";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "./delete-button";

export const metadata: Metadata = { title: "จัดการอีเวนต์" };

export default async function AdminEventsPage({
  searchParams,
}: PageProps<"/admin/events">) {
  await requireAdmin();
  const { cursor } = await searchParams;
  const { items, nextCursor } = await getEvents({
    limit: 20,
    cursor: typeof cursor === "string" ? cursor : undefined,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">จัดการอีเวนต์</h1>
        <Link href="/admin/events/new" className={buttonStyles()}>
          + สร้างอีเวนต์
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="ยังไม่มีอีเวนต์"
          description="เริ่มสร้างอีเวนต์แรกได้เลย"
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">ชื่อ</th>
                <th className="px-4 py-3 font-medium">วันเวลา</th>
                <th className="px-4 py-3 text-right font-medium">
                  จองแล้ว / ทั้งหมด
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((event) => (
                <tr key={event.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/events/${event.id}`}
                      className="font-medium hover:text-indigo-600"
                    >
                      {event.name}
                    </Link>
                    <p className="text-xs text-gray-500">{event.location}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {formatDateTime(event.startsAt)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {(event.totalSeats - event.availableSeats).toLocaleString()}{" "}
                    / {event.totalSeats.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-start justify-end gap-2">
                      <Link
                        href={`/admin/events/${event.id}/edit`}
                        className={buttonStyles({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        แก้ไข
                      </Link>
                      <DeleteButton eventId={event.id} eventName={event.name} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav className="flex justify-between">
        {cursor ? (
          <Link
            href="/admin/events"
            className="text-sm text-indigo-600 hover:underline"
          >
            ← กลับหน้าแรก
          </Link>
        ) : (
          <span />
        )}
        {nextCursor && (
          <Link
            href={`/admin/events?cursor=${encodeURIComponent(nextCursor)}`}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            ถัดไป →
          </Link>
        )}
      </nav>
    </div>
  );
}

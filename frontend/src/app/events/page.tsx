import type { Metadata } from "next";
import Link from "next/link";
import { getEvents } from "@/lib/api/event";
import { EventCard } from "@/components/event-card";
import { SearchForm } from "@/components/search-form";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "อีเวนต์ทั้งหมด" };

function getQueryParam(
  value: string | string[] | undefined,
): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

export default async function EventsPage({
  searchParams,
}: PageProps<"/events">) {
  const params = await searchParams;
  const q = getQueryParam(params.q);
  const cursor = getQueryParam(params.cursor);

  const { items, nextCursor } = await getEvents({ q, cursor });

  const nextHref = nextCursor
    ? `/events?${new URLSearchParams({ ...(q && { q }), cursor: nextCursor })}`
    : null;

  return (
    <div className="space-y-6 md:p-7 p-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold">
          {q ? `ผลการค้นหา "${q}"` : "อีเวนต์ทั้งหมด"}
        </h1>
        <SearchForm defaultValue={q} />
      </div>

      {items.length === 0 ? (
        <EmptyState
          title={q ? "ไม่พบอีเวนต์ที่ค้นหา" : "ยังไม่มีอีเวนต์"}
          description={q ? "ลองค้นหาด้วยคำอื่น" : undefined}
          action={
            q && (
              <Link
                href="/events"
                className="text-sm text-indigo-600 hover:underline"
              >
                ดูอีเวนต์ทั้งหมด
              </Link>
            )
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}

      <nav className="flex justify-between">
        {cursor ? (
          <Link
            href={q ? `/events?q=${encodeURIComponent(q)}` : "/events"}
            className="text-sm text-indigo-600 hover:underline"
          >
            ← กลับหน้าแรก
          </Link>
        ) : (
          <span />
        )}
        {nextHref && (
          <Link
            href={nextHref}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm hover:bg-gray-50"
          >
            ถัดไป →
          </Link>
        )}
      </nav>
    </div>
  );
}

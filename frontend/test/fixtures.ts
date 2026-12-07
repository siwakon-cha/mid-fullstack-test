import type { Booking, Event, User } from "@/types/api";
import { ApiRequestError } from "@/lib/api/client";

const DAY = 24 * 60 * 60 * 1000;
export const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 1,
    name: "Bangkok Jazz Night",
    description: "ดนตรีแจ๊สริมแม่น้ำ",
    location: "Riverside Hall",
    totalSeats: 100,
    availableSeats: 60,
    startsAt: inDays(7),
    endsAt: inDays(7.1),
    createdAt: inDays(-30),
    updatedAt: inDays(-1),
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 10,
    quantity: 2,
    status: "active",
    cancelledAt: null,
    event: { id: 1, name: "Bangkok Jazz Night", startsAt: inDays(7), location: "Riverside Hall" },
    createdAt: inDays(-2),
    ...overrides,
  };
}

export const userFixture: User = { id: 2, firstName: "Somchai", lastName: "Jaidee", email: "user@example.com", role: "user" };
export const adminFixture: User = { id: 1, firstName: "Admin", lastName: "System", email: "admin@example.com", role: "admin" };

export function apiError(status: number, code: string, message: string, details?: Record<string, string>) {
  return new ApiRequestError(status, { error: { code, message, details } });
}

export function formData(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

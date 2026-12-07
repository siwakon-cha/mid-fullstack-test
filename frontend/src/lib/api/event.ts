import "server-only";
import { ApiRequestError, apiFetch } from "./client";
import type { CreateEventRequest, Event, EventListParams, Pagination, UpdateEventRequest } from "@/types/api";

const DEFAULT_LIMIT = 9; // grid 3 คอลัมน์ x 3 แถว

export async function getEvents({ q, cursor, limit = DEFAULT_LIMIT }: EventListParams = {}): Promise<Pagination<Event>> {
    // URLSearchParams encode auto value
    const params = new URLSearchParams({ limit: String(limit) });
    if (q) params.set("q", q);
    if (cursor) params.set("cursor", cursor);
    return apiFetch<Pagination<Event>>(`/api/events?${params}`);
}

// 404 → res null render page -> notFound() then error throw in error.tsx page.
export async function getEventById(id: number): Promise<Event | null> {
    try {
        return await apiFetch<Event>(`/api/events/${id}`);
    } catch (err) {
        if (err instanceof ApiRequestError && err.status === 404) return null;
        throw err;
    }
}

// api get event
export async function createEvent(input: CreateEventRequest): Promise<Event> {
    return apiFetch<Event>("/api/events", { method: "POST", body: JSON.stringify(input) });
}

// api update event
export async function updateEvent(id: number, input: UpdateEventRequest): Promise<Event> {
    return apiFetch<Event>(`/api/events/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

// api delete event
export async function deleteEvent(id: number): Promise<void> {
    await apiFetch<void>(`/api/events/${id}`, { method: "DELETE" });
}
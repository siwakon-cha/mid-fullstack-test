import "server-only";
import { apiFetch } from "./client";
import type { Booking, CreateBookingRequest } from "@/types/api";

// api get booking
export async function getMyBookings(): Promise<Booking[]> {
    return apiFetch<Booking[]>("/api/me/bookings");
}

// api create booking
export async function createBooking(eventId: number, input: CreateBookingRequest): Promise<Booking> {
    return apiFetch<Booking>(`/api/events/${eventId}/bookings`, { method: "POST", body: JSON.stringify(input) });
}

// api cancel booking (update)
export async function cancelBooking(bookingId: number): Promise<Booking> {
    return apiFetch<Booking>(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
}
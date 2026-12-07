/**
 * @jest-environment node
 */
// Runs in node: needs Node's fetch/Request/Response.
import { cancelBooking, createBooking, getMyBookings } from "@/lib/api/booking";
import { fetchMock, json, lastCall } from "@test/fetch";

describe("booking API", () => {
  it("ใช้ endpoint ตามที่ backend กำหนด", async () => {
    fetchMock.mockImplementation(async () => json([]));

    await getMyBookings();
    expect(lastCall().url.pathname).toBe("/api/me/bookings");

    await createBooking(3, { quantity: 2 });
    expect(lastCall()).toMatchObject({ method: "POST", body: { quantity: 2 } });
    expect(lastCall().url.pathname).toBe("/api/events/3/bookings");

    await cancelBooking(7);
    expect(lastCall().method).toBe("POST");
    expect(lastCall().url.pathname).toBe("/api/bookings/7/cancel");
  });
});

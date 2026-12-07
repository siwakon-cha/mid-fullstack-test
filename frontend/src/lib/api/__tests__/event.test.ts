/**
 * @jest-environment node
 */
// Runs in node: needs Node's fetch/Request/Response.
import { createEvent, deleteEvent, getEventById, getEvents, updateEvent } from "@/lib/api/event";
import { makeEvent } from "@test/fixtures";
import { fetchMock, json, lastCall } from "@test/fetch";

describe("event API", () => {
  it("getEvents: ส่ง limit default 9 และ encode คำค้นหา/cursor", async () => {
    fetchMock.mockImplementation(async () => json({ items: [], nextCursor: null }));

    await getEvents();
    expect(lastCall().url.search).toBe("?limit=9");

    await getEvents({ q: "jazz & blues", cursor: "abc=", limit: 20 });
    const { searchParams } = lastCall().url;
    expect(searchParams.get("q")).toBe("jazz & blues");
    expect(searchParams.get("cursor")).toBe("abc=");
    expect(searchParams.get("limit")).toBe("20");
  });

  it("getEventById: 404 → null (หน้าจะแสดง not found)", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "NOT_FOUND", message: "x" } }, 404));
    await expect(getEventById(99)).resolves.toBeNull();
  });

  it("getEventById: error อื่น → throw", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "INTERNAL_ERROR", message: "x" } }, 500));
    await expect(getEventById(1)).rejects.toMatchObject({ status: 500 });
  });

  it("create / update / delete ใช้ method และ path ถูกต้อง", async () => {
    const input = { name: "n", description: "", location: "l", startsAt: "s", endsAt: "e", totalSeats: 1 };
    fetchMock.mockImplementation(async () => json(makeEvent()));

    await createEvent(input);
    expect(lastCall()).toMatchObject({ method: "POST", body: input });
    expect(lastCall().url.pathname).toBe("/api/events");

    await updateEvent(5, input);
    expect(lastCall()).toMatchObject({ method: "PUT", body: input });
    expect(lastCall().url.pathname).toBe("/api/events/5");

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await deleteEvent(5);
    expect(lastCall().method).toBe("DELETE");
  });
});

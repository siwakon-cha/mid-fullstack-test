/**
 * @jest-environment node
 */
// Runs in node: needs Node's fetch/Request/Response.
import { ApiRequestError, apiFetch, apiRequest, toErrorState } from "@/lib/api/client";
import { mockCookies } from "@test/next-headers";

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
global.fetch = fetchMock as unknown as typeof fetch;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => mockCookies.clear());

describe("apiRequest", () => {
  it("ส่ง cookie access_token ของ user ต่อไปให้ backend (server-to-server ไม่มี browser แนบให้)", async () => {
    mockCookies.set("access_token", "jwt-123");
    fetchMock.mockResolvedValueOnce(json({ ok: true }));

    await apiRequest("/api/auth/me");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost/api/auth/me");
    const headers = new Headers(init.headers);
    expect(headers.get("Cookie")).toBe("access_token=jwt-123");
    expect(headers.get("Accept")).toBe("application/json");
    expect(init.cache).toBe("no-store");
  });

  it("ไม่ได้ login → ไม่ส่ง Cookie header", async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await apiRequest("/api/events");
    expect(new Headers(fetchMock.mock.calls[0][1].headers).has("Cookie")).toBe(false);
  });

  it("มี body → ใส่ Content-Type: application/json ให้อัตโนมัติ", async () => {
    fetchMock.mockResolvedValueOnce(json({}, 201));
    await apiRequest("/api/events", { method: "POST", body: "{}" });
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Content-Type")).toBe("application/json");
  });

  it("backend ตอบ error → throw ApiRequestError พร้อม code/message/details จาก backend", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "VALIDATION_ERROR", message: "ข้อมูลไม่ถูกต้อง", details: { name: "required" } } }, 400),
    );

    const err = await apiRequest("/api/events", { method: "POST", body: "{}" }).catch((e) => e);

    expect(err).toBeInstanceOf(ApiRequestError);
    expect(err).toMatchObject({ status: 400, code: "VALIDATION_ERROR", message: "ข้อมูลไม่ถูกต้อง", fieldErrors: { name: "required" } });
  });

  it("body ไม่ใช่ JSON (เช่น nginx 502) → ยัง throw ApiRequestError ที่อ่านได้", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>Bad Gateway</html>", { status: 502 }));
    const err = await apiRequest("/api/events").catch((e) => e);
    expect(err).toMatchObject({ status: 502, code: "INTERNAL_ERROR", message: "Request failed (502)" });
  });
});

describe("apiFetch", () => {
  it("แปลง JSON เป็น object", async () => {
    fetchMock.mockResolvedValueOnce(json({ id: 1 }));
    await expect(apiFetch("/api/events/1")).resolves.toEqual({ id: 1 });
  });

  it("204 No Content → undefined (ไม่พยายามอ่าน body ว่าง)", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiFetch("/api/events/1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});

describe("toErrorState", () => {
  it("ส่ง error ราย field จาก backend ต่อไปให้ฟอร์ม", () => {
    const err = new ApiRequestError(400, {
      error: { code: "VALIDATION_ERROR", message: "ข้อมูลไม่ถูกต้อง", details: { endsAt: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม" } },
    });
    expect(toErrorState(err)).toEqual({
      status: "error",
      message: "ข้อมูลไม่ถูกต้อง",
      fieldErrors: { endsAt: "เวลาสิ้นสุดต้องหลังเวลาเริ่ม" },
    });
  });

  it("error ที่ไม่มี details → fieldErrors undefined (ฟอร์มแสดงเป็นข้อความรวม)", () => {
    const err = new ApiRequestError(409, { error: { code: "SOLD_OUT", message: "ที่นั่งเต็มแล้ว" } });
    expect(toErrorState(err)).toEqual({ status: "error", message: "ที่นั่งเต็มแล้ว", fieldErrors: undefined });
  });
});

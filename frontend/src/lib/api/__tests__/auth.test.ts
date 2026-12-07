/**
 * @jest-environment node
 */
// Runs in node: needs Node's fetch/Request/Response.
import { getCurrentUser, login, logout, register, requireAdmin, requireUser } from "@/lib/api/auth";
import { cookieStore, mockCookies } from "@test/next-headers";
import { RedirectError } from "@test/next-navigation";
import { adminFixture, userFixture } from "@test/fixtures";

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
global.fetch = fetchMock as unknown as typeof fetch;

function json(body: unknown, status = 200, setCookie?: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (setCookie) headers.append("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}

beforeEach(() => mockCookies.clear());

describe("login / register: ย้าย cookie จาก backend ไปเก็บที่ browser", () => {
  it("login สำเร็จ → ตั้ง cookie httpOnly ด้วย token และอายุเดียวกับที่ backend ออก", async () => {
    fetchMock.mockResolvedValueOnce(
      json(userFixture, 200, "access_token=jwt-abc; Path=/; Max-Age=3600; HttpOnly; SameSite=Lax"),
    );

    await expect(login({ email: "user@example.com", password: "User@1234" })).resolves.toEqual(userFixture);

    expect(cookieStore.set).toHaveBeenCalledWith("access_token", "jwt-abc", expect.objectContaining({
      // Browser JS cannot read the token (XSS protection).
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 3600,
    }));
  });

  it("register สำเร็จ → login ให้ทันที (ตั้ง cookie)", async () => {
    fetchMock.mockResolvedValueOnce(json(userFixture, 201, "access_token=jwt-new; Path=/; Max-Age=86400; HttpOnly"));
    await register({ firstName: "A", lastName: "B", email: "a@b.com", password: "Password123" });
    expect(mockCookies.get("access_token")?.value).toBe("jwt-new");
  });

  it("login ผิด → throw error ของ backend และไม่ตั้ง cookie", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "INVALID_CREDENTIALS", message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" } }, 401));
    await expect(login({ email: "x@y.com", password: "bad" })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("logout → ลบ cookie", async () => {
    mockCookies.set("access_token", "jwt");
    await logout();
    expect(mockCookies.get("access_token")).toBeUndefined();
  });
});

describe("getCurrentUser", () => {
  it("ไม่มี cookie → null โดยไม่ยิง API", async () => {
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("token หมดอายุ (401) → null แทนที่จะพังทั้งหน้า", async () => {
    mockCookies.set("access_token", "expired");
    fetchMock.mockResolvedValueOnce(json({ error: { code: "UNAUTHORIZED", message: "x" } }, 401));
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("backend ล่ม (500) → throw ให้ error boundary จัดการ", async () => {
    mockCookies.set("access_token", "jwt");
    fetchMock.mockResolvedValueOnce(json({ error: { code: "INTERNAL_ERROR", message: "x" } }, 500));
    await expect(getCurrentUser()).rejects.toMatchObject({ status: 500 });
  });
});

describe("requireUser / requireAdmin (ป้องกันหน้าตาม role)", () => {
  it("ไม่ได้ login → redirect /login", async () => {
    await expect(requireUser()).rejects.toEqual(new RedirectError("/login"));
  });

  it("user ทั่วไปเข้าหน้า admin → redirect /events", async () => {
    mockCookies.set("access_token", "jwt");
    fetchMock.mockResolvedValueOnce(json(userFixture));
    await expect(requireAdmin()).rejects.toEqual(new RedirectError("/events"));
  });

  it("admin → ผ่าน", async () => {
    mockCookies.set("access_token", "jwt");
    fetchMock.mockResolvedValueOnce(json(adminFixture));
    await expect(requireAdmin()).resolves.toEqual(adminFixture);
  });
});

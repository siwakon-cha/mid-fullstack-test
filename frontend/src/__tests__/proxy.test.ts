/**
 * @jest-environment node
 */
// Runs in node: needs Node's fetch/Request/Response.
import { NextRequest } from "next/server";
import { config, proxy } from "@/proxy";

describe("proxy", () => {
  it("ไม่มี cookie → redirect ไป /login พร้อมจำหน้าเดิมไว้ใน ?next=", () => {
    const res = proxy(new NextRequest("http://localhost/admin/events?cursor=abc"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/admin/events?cursor=abc");
  });

  it("มี cookie → ผ่าน (การเช็ค role จริงทำที่หน้า/backend)", () => {
    const req = new NextRequest("http://localhost/my-bookings", { headers: { cookie: "access_token=jwt" } });
    const res = proxy(req);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("ป้องกันเฉพาะหน้าที่ต้อง login", () => {
    expect(config.matcher).toEqual(["/my-bookings/:path*", "/admin/:path*"]);
  });
});

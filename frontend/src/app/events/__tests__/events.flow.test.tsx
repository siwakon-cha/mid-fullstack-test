// Flow test: real forms and server actions; only the API layer is mocked.
import { render, screen, within } from "@testing-library/react";
import EventsPage from "@/app/events/page";
import { getEvents } from "@/lib/api/event";
import { makeEvent } from "@test/fixtures";
import { pageProps } from "@test/page";

jest.mock("@/lib/api/event", () => ({ getEvents: jest.fn() }));
const mockGetEvents = jest.mocked(getEvents);

async function renderPage(searchParams: Record<string, string | string[]> = {}) {
  render(await EventsPage(pageProps({ searchParams })));
}

describe("หน้ารายการอีเวนต์", () => {
  it("แสดงการ์ดทุกอีเวนต์พร้อมที่นั่งคงเหลือ", async () => {
    mockGetEvents.mockResolvedValue({
      items: [makeEvent({ id: 1, name: "Jazz" }), makeEvent({ id: 2, name: "Rock", availableSeats: 0 })],
      nextCursor: null,
    });
    await renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "อีเวนต์ทั้งหมด" })).toBeInTheDocument();
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole("link")).toHaveAttribute("href", "/events/1");
    expect(within(cards[1]).getByText("เต็มแล้ว")).toBeInTheDocument();
    expect(mockGetEvents).toHaveBeenCalledWith({ q: undefined, cursor: undefined });
  });

  it("ยังไม่มีอีเวนต์ → empty state", async () => {
    mockGetEvents.mockResolvedValue({ items: [], nextCursor: null });
    await renderPage();
    expect(screen.getByRole("heading", { name: "ยังไม่มีอีเวนต์" })).toBeInTheDocument();
  });
});

describe("ค้นหาตามชื่อ", () => {
  it("ส่งคำค้นหาไป API, แสดงหัวข้อผลค้นหา และค้างคำไว้ในช่อง", async () => {
    mockGetEvents.mockResolvedValue({ items: [makeEvent({ name: "Jazz" })], nextCursor: null });
    await renderPage({ q: "jazz" });

    expect(mockGetEvents).toHaveBeenCalledWith({ q: "jazz", cursor: undefined });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent('ผลการค้นหา "jazz"');
    expect(screen.getByRole("searchbox")).toHaveValue("jazz");
  });

  it("ไม่พบผลลัพธ์ → บอกให้ลองคำอื่น พร้อมลิงก์ดูทั้งหมด", async () => {
    mockGetEvents.mockResolvedValue({ items: [], nextCursor: null });
    await renderPage({ q: "zzz" });

    expect(screen.getByRole("heading", { name: "ไม่พบอีเวนต์ที่ค้นหา" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ดูอีเวนต์ทั้งหมด" })).toHaveAttribute("href", "/events");
  });

  it.each([[{ q: "   " }], [{ q: ["a", "b"] }]])("ค่า q ว่าง/ผิดรูป %j → ไม่ส่งไป API", async (sp) => {
    mockGetEvents.mockResolvedValue({ items: [], nextCursor: null });
    await renderPage(sp);
    expect(mockGetEvents).toHaveBeenCalledWith({ q: undefined, cursor: undefined });
  });
});

describe("แบ่งหน้า (cursor pagination)", () => {
  it("มีหน้าถัดไป → ลิงก์ 'ถัดไป' พา cursor และคำค้นหาไปด้วย", async () => {
    mockGetEvents.mockResolvedValue({ items: [makeEvent()], nextCursor: "CUR+/=" });
    await renderPage({ q: "jazz" });

    const href = screen.getByRole("link", { name: "ถัดไป →" }).getAttribute("href")!;
    const url = new URL(href, "http://x");
    expect(url.pathname).toBe("/events");
    expect(url.searchParams.get("q")).toBe("jazz");
    expect(url.searchParams.get("cursor")).toBe("CUR+/=");
    expect(screen.queryByRole("link", { name: "← กลับหน้าแรก" })).not.toBeInTheDocument();
  });

  it("หน้าสุดท้าย → ไม่มีปุ่มถัดไป แต่มีลิงก์กลับหน้าแรก (คงคำค้นหา)", async () => {
    mockGetEvents.mockResolvedValue({ items: [makeEvent()], nextCursor: null });
    await renderPage({ q: "jazz rock", cursor: "abc" });

    expect(mockGetEvents).toHaveBeenCalledWith({ q: "jazz rock", cursor: "abc" });
    expect(screen.queryByRole("link", { name: "ถัดไป →" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← กลับหน้าแรก" })).toHaveAttribute("href", "/events?q=jazz%20rock");
  });
});

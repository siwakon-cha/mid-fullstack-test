import { parseEventForm } from "@/lib/validation/events";
import { formData } from "@test/fixtures";

const valid = {
  name: "Bangkok Jazz Night",
  description: "",
  location: "Lido Connect",
  startsAt: "2027-01-31T19:00",
  endsAt: "2027-01-31T22:00",
  totalSeats: "100",
};

describe("parseEventForm", () => {
  it("ข้อมูลถูกต้อง → แปลงเวลาไทยเป็น ISO และที่นั่งเป็นตัวเลข", () => {
    expect(parseEventForm(formData(valid))).toEqual({
      ok: true,
      data: {
        name: "Bangkok Jazz Night",
        description: "",
        location: "Lido Connect",
        startsAt: "2027-01-31T12:00:00.000Z",
        endsAt: "2027-01-31T15:00:00.000Z",
        totalSeats: 100,
      },
    });
  });

  it.each([
    ["name", { name: " " }],
    ["name", { name: "x".repeat(201) }],
    ["description", { description: "x".repeat(5001) }],
    ["location", { location: "" }],
    ["location", { location: "x".repeat(201) }],
    ["startsAt", { startsAt: "" }],
    ["endsAt", { endsAt: "" }],
    ["endsAt", { endsAt: "2027-01-31T18:00" }],
    ["endsAt", { endsAt: "2027-01-31T19:00" }],
    ["totalSeats", { totalSeats: "0" }],
    ["totalSeats", { totalSeats: "1.5" }],
    ["totalSeats", { totalSeats: "100001" }],
    ["totalSeats", { totalSeats: "abc" }],
  ])("error ที่ช่อง %s (%j)", (field, override) => {
    const result = parseEventForm(formData({ ...valid, ...override }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors).toHaveProperty(field);
  });

  // Limits must match the backend (internal/event/service.go).
  it.each([
    ["name 200 ตัว", { name: "x".repeat(200) }],
    ["location 200 ตัว", { location: "x".repeat(200) }],
    ["description 5000 ตัว", { description: "x".repeat(5000) }],
    ["ที่นั่ง 1", { totalSeats: "1" }],
    ["ที่นั่ง 100000", { totalSeats: "100000" }],
  ])("ค่าที่ขอบเขตพอดีต้องผ่าน: %s", (_label, override) => {
    expect(parseEventForm(formData({ ...valid, ...override }))).toMatchObject({ ok: true });
  });
});

import { formatDateTime, fromDateTimeLocal, toDateTimeLocal } from "@/lib/format";

describe("fromDateTimeLocal (ค่าจาก <input type=datetime-local> → ISO UTC)", () => {
  it("ตีความเป็นเวลาไทย (+07:00)", () => {
    expect(fromDateTimeLocal("2027-01-10T19:00")).toBe("2027-01-10T12:00:00.000Z");
  });

  it("ข้ามวันได้ถูกต้อง (ตี 2 เวลาไทย = 19:00 UTC ของวันก่อน)", () => {
    expect(fromDateTimeLocal("2027-01-10T02:00")).toBe("2027-01-09T19:00:00.000Z");
  });

  it.each(["", "2027-01-10", "2027-01-10 19:00", "2027-13-40T99:99", "abc"])(
    "รูปแบบไม่ถูกต้อง %j → null",
    (input) => {
      expect(fromDateTimeLocal(input)).toBeNull();
    },
  );
});

describe("toDateTimeLocal (ISO จาก API → ค่าใส่ input)", () => {
  it("แสดงเป็นเวลาไทยไม่ว่าเครื่องจะอยู่ timezone ไหน", () => {
    expect(toDateTimeLocal("2027-01-10T12:00:00Z")).toBe("2027-01-10T19:00");
  });

  it("แปลงไปกลับแล้วได้ค่าเดิม (ฟอร์มแก้ไขไม่ทำให้เวลาเลื่อน)", () => {
    const iso = "2027-03-15T05:30:00.000Z";
    expect(fromDateTimeLocal(toDateTimeLocal(iso))).toBe(iso);
  });
});

describe("formatDateTime", () => {
  it("แสดงผลเป็นภาษาไทย เวลากรุงเทพ", () => {
    const text = formatDateTime("2027-01-10T12:00:00Z");
    expect(text).toContain("19:00");
    expect(text).toMatch(/ม\.ค\./);
  });
});

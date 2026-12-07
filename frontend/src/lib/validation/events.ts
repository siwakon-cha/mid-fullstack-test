import type { CreateEventRequest } from "@/types/api";
import { fromDateTimeLocal } from "@/lib/format";

type ParseResult =
    | { ok: true; data: CreateEventRequest }
    | { ok: false; fieldErrors: Record<string, string> };

export function parseEventForm(formData: FormData): ParseResult {
    const name = String(formData.get("name") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const location = String(formData.get("location") ?? "").trim();
    const startsAt = fromDateTimeLocal(String(formData.get("startsAt") ?? ""));
    const endsAt = fromDateTimeLocal(String(formData.get("endsAt") ?? ""));
    const totalSeats = Number(formData.get("totalSeats"));

    const errors: Record<string, string> = {};
    if (name.length < 1 || name.length > 200) errors.name = "กรุณากรอกชื่อ (ไม่เกิน 200 ตัวอักษร)";
    if (description.length > 5000) errors.description = "รายละเอียดยาวเกิน 5,000 ตัวอักษร";
    if (location.length < 1) errors.location = "กรุณากรอกสถานที่";
    if (location.length > 200) errors.location = "กรุณากรอกสถานที่ (ไม่เกิน 200 ตัวอักษร)";
    if (!startsAt) errors.startsAt = "กรุณาระบุวันเวลาเริ่ม";
    if (!endsAt) errors.endsAt = "กรุณาระบุวันเวลาสิ้นสุด";
    if (startsAt && endsAt && endsAt <= startsAt) errors.endsAt = "เวลาสิ้นสุดต้องหลังเวลาเริ่ม";
    if (!Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 100_000) {
        errors.totalSeats = "จำนวนที่นั่งต้องเป็นจำนวนเต็ม 1–100,000";
    }

    if (Object.keys(errors).length > 0 || !startsAt || !endsAt) {
        return { ok: false, fieldErrors: errors };
    }
    return { ok: true, data: { name, description, location, startsAt, endsAt, totalSeats } };
}
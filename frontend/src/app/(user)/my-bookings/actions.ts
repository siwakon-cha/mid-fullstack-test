"use server";

import { refresh } from "next/cache";
import { cancelBooking } from "@/lib/api/booking";
import { ApiRequestError } from "@/lib/api/client";
import { requireUser } from "@/lib/api/auth";
import type { ActionState } from "@/lib/action-state";

export async function cancelBookingAction(
    bookingId: number,
    _prevState: ActionState,
    _formData: FormData,
): Promise<ActionState> {
    await requireUser();

    try {
        await cancelBooking(bookingId);
    } catch (err) {
        if (err instanceof ApiRequestError) {
            return { status: "error", message: err.message };
        }
        throw err;
    }
    // ถ้าไม่ใช่ ให้ตอบ 404 Not Found แทน 403 เพื่อไม่ให้รู้ว่า booking id นั้นมีอยู่จริง
    refresh();
    return { status: "success", message: "ยกเลิกการจองแล้ว" };
}
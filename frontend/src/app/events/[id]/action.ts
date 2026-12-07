"use server"

import { refresh } from "next/cache"
import { createBooking } from "@/lib/api/booking"
import { ApiRequestError } from "@/lib/api/client"
import { requireUser } from "@/lib/api/auth"
import type { ActionState } from "@/lib/action-state"

export async function bookingEventAction(
    eventId: number,
    _prevState: ActionState,
    formdata: FormData,
): Promise<ActionState> {
    await requireUser();

    const quantity = Number(formdata.get("quantity"));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 4) {
        return { status: "error", message: "จำนวนที่นั่งไม่อยู่ในระหว่าง 1-4 ที่นั่ง" }
    }

    try {
        await createBooking(eventId, { quantity });
    } catch (err) {
        if (err instanceof ApiRequestError) {
            return { status: "error", message: err.message };
        }
        throw err;
    }

    refresh();
    return { status: "success", message: `จองสำเร็จ ${quantity} ที่นั่ง` }
}
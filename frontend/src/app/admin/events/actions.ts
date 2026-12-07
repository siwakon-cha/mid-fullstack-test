"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/api/auth";
import { createEvent, updateEvent, deleteEvent } from "@/lib/api/event";
import { ApiRequestError, toErrorState } from "@/lib/api/client";
import { parseEventForm } from "@/lib/validation/events";

import type { ActionState } from "@/lib/action-state";

export async function createEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
    await requireAdmin(); // check role user allow for admin.

    const parsed = parseEventForm(formData);
    if (!parsed.ok) {
        return { status: "error", message: "กรุณาตรวจสอบข้อมูล", fieldErrors: parsed.fieldErrors };
    }

    try {
        await createEvent(parsed.data);
    } catch (err) {
        if (err instanceof ApiRequestError) return toErrorState(err);
        throw err;
    }


    redirect("/admin/events");
}

export async function updateEventAction(
    eventId: number,
    _prev: ActionState,
    formData: FormData,
): Promise<ActionState> {
    await requireAdmin();

    const parsed = parseEventForm(formData);
    if (!parsed.ok) {
        return { status: "error", message: "กรุณาตรวจสอบข้อมูล", fieldErrors: parsed.fieldErrors };
    }

    try {
        await updateEvent(eventId, parsed.data);
    } catch (err) {
        if (err instanceof ApiRequestError) return toErrorState(err);
        throw err;
    }

    redirect("/admin/events");
}

export async function deleteEventAction(
    eventId: number,
    _prev: ActionState,
    _formData: FormData,
): Promise<ActionState> {
    await requireAdmin();

    try {
        await deleteEvent(eventId);
    } catch (err) {
        if (err instanceof ApiRequestError) return toErrorState(err);
        throw err;
    }

    refresh();
    return { status: "success", message: "ลบอีเวนต์แล้ว" };
}
"use server";

import { redirect } from "next/navigation";
import { login, logout, register } from "@/lib/api/auth";
import { ApiRequestError, toErrorState } from "@/lib/api/client";
import { parseLoginForm, parseRegisterForm } from "@/lib/validation/auth";
import { safeRedirectPath } from "@/lib/safe-redirect";
import type { ActionState } from "@/lib/action-state";

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
    const parsed = parseLoginForm(formData);
    if (!parsed.ok) return { status: "error", message: "กรุณาตรวจสอบข้อมูล", fieldErrors: parsed.fieldErrors };

    try {
        await login(parsed.data);
    } catch (err) {
        if (err instanceof ApiRequestError) return toErrorState(err);
        throw err;
    }

    redirect(safeRedirectPath(formData.get("next")));
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
    const parsed = parseRegisterForm(formData);
    if (!parsed.ok) return { status: "error", message: "กรุณาตรวจสอบข้อมูล", fieldErrors: parsed.fieldErrors };

    try {
        await register(parsed.data);
    } catch (err) {
        if (err instanceof ApiRequestError) {
            // EMAIL_TAKEN → แสดง error ใต้ช่องอีเมลแทนข้อความรวม
            if (err.code === "EMAIL_TAKEN") {
                return { status: "error", message: err.message, fieldErrors: { email: err.message } };
            }
            return { status: "error", message: err.message };
        }
        throw err;
    }

    redirect("/events");
}

export async function logoutAction(): Promise<void> {
    await logout();
    redirect("/events");
}
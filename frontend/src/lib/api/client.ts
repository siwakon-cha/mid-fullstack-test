import "server-only";
import { cookies } from "next/headers";
import type { ApiError } from "@/types/api";
import type { ActionState } from "@/lib/action-state";
import { AUTH_COOKIE } from "@/lib/constants";

const API_URL = process.env.API_URL ?? "http://localhost";

export class ApiRequestError extends Error {
    readonly status: number;
    readonly body: ApiError;

    constructor(status: number, body: ApiError) {
        super(body.error.message);
        this.name = "ApiRequestError";
        this.status = status;
        this.body = body;
    }

    get code(): string {
        return this.body.error.code;
    }

    get fieldErrors(): Record<string, string> | undefined {
        return this.body.error.details;
    }
}

export function toErrorState(err: ApiRequestError): ActionState {
    return { status: "error", message: err.message, fieldErrors: err.fieldErrors };
}

export async function apiRequest(path: string, init: RequestInit = {}): Promise<Response> {
    const token = (await cookies()).get(AUTH_COOKIE)?.value;

    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    if (init.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    if (token) {
        headers.set("Cookie", `${AUTH_COOKIE}=${token}`);
    }

    // no-store: not cache data need for realtime data
    const res = await fetch(`${API_URL}${path}`, { ...init, headers, cache: "no-store" });

    if (!res.ok) {
        const body = (await res.json().catch(() => null)) as ApiError | null;
        throw new ApiRequestError(
            res.status,
            body ?? { error: { code: "INTERNAL_ERROR", message: `Request failed (${res.status})` } },
        );
    }
    return res;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await apiRequest(path, init);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
}
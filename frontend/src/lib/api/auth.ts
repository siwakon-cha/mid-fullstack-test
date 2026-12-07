import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { LoginRequest, RegisterRequest, User } from "@/types/api";
import { ApiRequestError, apiFetch, apiRequest } from "@/lib/api/client";
import { AUTH_COOKIE } from "@/lib/constants";

async function forwardAuthCookie(res: Response) {
    const raw = res.headers.getSetCookie().find((c) => c.startsWith(`${AUTH_COOKIE}=`));
    if (!raw) throw new Error("backend did not set auth cookie");

    const token = raw.slice(AUTH_COOKIE.length + 1).split(";")[0];
    const maxAge = Number(/max-age=(\d+)/i.exec(raw)?.[1] ?? 60 * 60 * 24);

    (await cookies()).set(AUTH_COOKIE, token, {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === "true",
        sameSite: "lax",
        path: "/",
        maxAge, // อายุเท่ากับ JWT ที่ backend ออกให้
    });
}

// cache data api me
export const getCurrentUser = cache(async (): Promise<User | null> => {
    const token = (await cookies()).get(AUTH_COOKIE)?.value;
    if (!token) return null;

    try {
        return await apiFetch<User>("/api/auth/me");
    } catch (err) {
        // check token expired
        if (err instanceof ApiRequestError && err.status === 401) return null;
        throw err;
    }
});

export async function login(input: LoginRequest): Promise<User> {
    const res = await apiRequest("/api/auth/login", { method: "POST", body: JSON.stringify(input) });
    await forwardAuthCookie(res);
    return (await res.json()) as User;
}

export async function register(input: RegisterRequest): Promise<User> {
    const res = await apiRequest("/api/auth/register", { method: "POST", body: JSON.stringify(input) });
    await forwardAuthCookie(res); // สมัครเสร็จแล้ว login ให้ทันที
    return (await res.json()) as User;
}

// JWT is stateless: logout = delete cookie at browser
export async function logout(): Promise<void> {
    (await cookies()).delete(AUTH_COOKIE);
}

export async function requireUser(): Promise<User> {
    const user = await getCurrentUser();
    if (!user) redirect("/login");
    return user;
}

export async function requireAdmin(): Promise<User> {
    const user = await requireUser();
    if (user.role !== "admin") redirect("/events");
    return user;
}
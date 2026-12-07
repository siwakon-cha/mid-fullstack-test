import { connection } from "next/server";

/** healthcheck from docker: response to 200  when Next server still working */
export async function GET() {
    await connection(); // บอก Next ว่าห้าม prerender ตอน build ต้องตอบสดๆ ทุกครั้งที่ถูกเรียก
    return Response.json({ status: "ok" });
}
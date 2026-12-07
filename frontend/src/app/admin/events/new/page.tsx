import type { Metadata } from "next";
import { requireAdmin } from "@/lib/api/auth";
import { EventForm } from "../event-form";
import { createEventAction } from "../actions";

export const metadata: Metadata = { title: "สร้างอีเวนต์" };

export default async function NewEventPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">สร้างอีเวนต์</h1>
      <EventForm action={createEventAction} submitLabel="สร้างอีเวนต์" />
    </div>
  );
}

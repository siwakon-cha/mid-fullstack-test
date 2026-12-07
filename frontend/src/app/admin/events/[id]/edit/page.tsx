import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/api/auth";
import { getEventById } from "@/lib/api/event";
import { EventForm } from "../../event-form";
import { updateEventAction } from "../../actions";

export default async function EditEventPage({
  params,
}: PageProps<"/admin/events/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const eventId = Number(id);
  if (!Number.isInteger(eventId) || eventId <= 0) notFound();

  const event = await getEventById(eventId);
  if (!event) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">แก้ไข: {event.name}</h1>
      <EventForm
        key={event.updatedAt}
        action={updateEventAction.bind(null, event.id)}
        event={event}
        submitLabel="บันทึกการแก้ไข"
      />
    </div>
  );
}

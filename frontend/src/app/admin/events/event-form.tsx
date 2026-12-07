"use client";

import { startTransition, useActionState, type SubmitEvent } from "react";
import Link from "next/link";
import type { Event } from "@/types/api";
import { idleState, type ActionState } from "@/lib/action-state";
import { toDateTimeLocal } from "@/lib/format";
import { FormField } from "@/components/ui/form-field";
import { Button, buttonStyles } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

interface EventFormProps {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  event?: Event;
  submitLabel: string;
}

export function EventForm({ action, event, submitLabel }: EventFormProps) {
  const [state, formAction, isPending] = useActionState(action, idleState);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-gray-200 bg-white p-6"
    >
      {state.status === "error" && <Alert type="error">{state.message}</Alert>}

      <FormField
        label="ชื่ออีเวนต์"
        name="name"
        defaultValue={event?.name}
        error={errors.name}
        required
      />

      <div className="space-y-1">
        <label htmlFor="description" className="block text-sm font-medium">
          รายละเอียด
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={event?.description}
          className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
        />
        {errors.description && (
          <p className="text-xs text-red-600">{errors.description}</p>
        )}
      </div>

      <FormField
        label="สถานที่"
        name="location"
        defaultValue={event?.location}
        error={errors.location}
        required
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="เริ่ม (เวลาไทย)"
          name="startsAt"
          type="datetime-local"
          defaultValue={event ? toDateTimeLocal(event.startsAt) : undefined}
          error={errors.startsAt}
          required
        />
        <FormField
          label="สิ้นสุด (เวลาไทย)"
          name="endsAt"
          type="datetime-local"
          defaultValue={event ? toDateTimeLocal(event.endsAt) : undefined}
          error={errors.endsAt}
          required
        />
      </div>

      <FormField
        label="จำนวนที่นั่งทั้งหมด"
        name="totalSeats"
        type="number"
        min={1}
        defaultValue={event?.totalSeats}
        error={errors.totalSeats}
        required
      />

      <div className="flex justify-end gap-2">
        <Link
          href="/admin/events"
          className={buttonStyles({ variant: "secondary" })}
        >
          ยกเลิก
        </Link>
        <Button
          type="submit"
          isLoading={isPending}
          loadingText="กำลังบันทึก..."
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

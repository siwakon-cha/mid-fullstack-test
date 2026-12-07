"use client";

import { useActionState } from "react";
import { bookingEventAction } from "./action";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { idleState } from "@/lib/action-state";

interface BookingFormProps {
  eventId: number;
  maxQuantity: number;
}

export function BookingForm(props: BookingFormProps) {
  const [state, formAction, isPending] = useActionState(
    bookingEventAction.bind(null, props.eventId),
    idleState,
  );

  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm font-medium">
        จำนวนที่นั่ง
        <select
          name="quantity"
          defaultValue="1"
          disabled={isPending}
          className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
        >
          {Array.from({ length: props.maxQuantity }, (_, i) => i + 1).map(
            (n) => (
              <option key={n} value={n}>
                {n} ที่นั่ง
              </option>
            ),
          )}
        </select>
      </label>

      <Button
        type="submit"
        variant="primary"
        size="sm"
        isLoading={isPending}
        loadingText="กำลังจอง"
        className="w-full cursor-pointer"
      >
        จองที่นั่ง
      </Button>

      {
        <div aria-live="polite">
          {state.status === "success" && (
            <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {state.message}{" "}
              <Link href="/my-bookings" className="font-medium underline">
                การจองของฉัน
              </Link>
            </p>
          )}
          {state.status === "error" && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {state.message}
            </p>
          )}
        </div>
      }
    </form>
  );
}

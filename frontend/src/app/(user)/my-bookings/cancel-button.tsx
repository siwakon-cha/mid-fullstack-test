"use client";

import { useActionState, useId, useState } from "react";
import { cancelBookingAction } from "./actions";
import { idleState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface Props {
  bookingId: number;
  eventName: string;
}

export function CancelButton(props: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={() => setOpen(true)}
      >
        ยกเลิกการจอง
      </Button>
      {open && (
        <CancelBookingDialog {...props} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function CancelBookingDialog({
  bookingId,
  eventName,
  onClose,
}: Props & { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(
    cancelBookingAction.bind(null, bookingId),
    idleState,
  );
  const titleId = useId();
  const failed = state.status === "error";

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!isPending}
      labelledBy={titleId}
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {failed ? "ยกเลิกการจองไม่สำเร็จ" : "ยืนยันการยกเลิกการจอง"}
      </h2>
      <p
        className="mt-1 text-sm text-gray-600"
        role={failed ? "alert" : undefined}
      >
        {failed ? (
          state.message
        ) : (
          <>
            ยกเลิกการจอง{" "}
            <span className="font-medium text-gray-900">
              &ldquo;{eventName}&rdquo;
            </span>{" "}
            ใช่หรือไม่? ที่นั่งจะถูกคืนเข้าระบบและอาจมีคนอื่นจองไปทันที
          </>
        )}
      </p>

      <div className="mt-6 flex justify-end gap-2">
        {failed ? (
          <Button type="button" variant="secondary" onClick={onClose} autoFocus>
            ปิด
          </Button>
        ) : (
          <form action={formAction} className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isPending}
              autoFocus
              className="cursor-pointer"
            >
              ไม่ยกเลิก
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isPending}
              loadingText="กำลังยกเลิก..."
              className="bg-red-600 text-red-700 hover:text-white hover:bg-red-700 cursor-pointer"
            >
              ยืนยันยกเลิก
            </Button>
          </form>
        )}
      </div>
    </Dialog>
  );
}

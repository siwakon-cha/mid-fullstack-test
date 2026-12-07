"use client";

import { useActionState, useId, useState } from "react";
import { deleteEventAction } from "./actions";
import { idleState } from "@/lib/action-state";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface Props {
  eventId: number;
  eventName: string;
}

export function DeleteButton(props: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={() => setOpen(true)}
      >
        ลบ
      </Button>
      {open && <DeleteEventDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function DeleteEventDialog({
  eventId,
  eventName,
  onClose,
}: Props & { onClose: () => void }) {
  const [state, formAction, isPending] = useActionState(
    deleteEventAction.bind(null, eventId),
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
      <div className="flex gap-4">
        <div
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-lg font-bold text-red-600"
        >
          !
        </div>
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold">
            {failed ? "ลบอีเวนต์ไม่สำเร็จ" : "ยืนยันการลบอีเวนต์"}
          </h2>
          <p
            className="mt-1 text-sm text-gray-600"
            role={failed ? "alert" : undefined}
          >
            {failed ? (
              state.message
            ) : (
              <>
                ต้องการลบ{" "}
                <span className="font-medium text-gray-900">
                  &ldquo;{eventName}&rdquo;
                </span>{" "}
                ใช่หรือไม่? การลบนี้ย้อนกลับไม่ได้
              </>
            )}
          </p>
        </div>
      </div>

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
              ยกเลิก
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={isPending}
              loadingText="กำลังลบ..."
              className="bg-red-600 text-red-700 hover:text-white hover:bg-red-700 cursor-pointer"
            >
              ลบอีเวนต์
            </Button>
          </form>
        )}
      </div>
    </Dialog>
  );
}

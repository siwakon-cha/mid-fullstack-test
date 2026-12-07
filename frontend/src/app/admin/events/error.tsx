"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/error-state";

export default function AdminEventsError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorState title="โหลดข้อมูลจัดการอีเวนต์ไม่สำเร็จ" onRetry={retry} />
  );
}

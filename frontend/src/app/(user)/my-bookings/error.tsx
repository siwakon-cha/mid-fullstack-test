"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/error-state";

interface MyBookingsErrorProps {
  error: unknown;
  retry: () => void;
}

export default function MyBookingsError(props: MyBookingsErrorProps) {
  useEffect(() => {
    console.error(props.error);
  }, [props.error]);
  return <ErrorState title="โหลดการจองของคุณไม่สำเร็จ" onRetry={props.retry} />;
}

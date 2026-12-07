import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const TYPE = {
  success: "bg-green-50 text-green-700 border-green-200",
  error: "bg-red-50 text-red-700 border-red-200",
  info: "bg-gray-50 text-gray-700 border-gray-200",
} as const;

export function Alert({
  type,
  children,
}: {
  type: keyof typeof TYPE;
  children: ReactNode;
}) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn("rounded-lg border p-3 text-sm", TYPE[type])}
    >
      {children}
    </div>
  );
}

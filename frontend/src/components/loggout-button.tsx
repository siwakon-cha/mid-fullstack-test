"use client";

import { useFormStatus } from "react-dom";
import { Spinner } from "./ui/spinner";

export function LogoutButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-wait disabled:opacity-60"
    >
      {pending && <Spinner />}
      {pending ? "กำลังออกจากระบบ" : "ออกจากระบบ"}
    </button>
  );
}

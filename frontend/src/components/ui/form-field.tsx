import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
}

export function FormField({
  label,
  name,
  error,
  className,
  ...props
}: FormFieldProps) {
  const errorId = `${name}-error`;
  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined} // screen reader อ่าน error ต่อจาก label
        className={cn(
          "block w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2",
          error
            ? "border-red-400 focus:ring-red-200"
            : "border-gray-300 focus:ring-indigo-200",
          className,
        )}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

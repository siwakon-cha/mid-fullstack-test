import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6 md:p-7 p-3">
      <Skeleton className="h-8 w-48" />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton className="h-44 rounded-xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}

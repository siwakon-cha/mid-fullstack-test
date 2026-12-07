import { Button } from "./button";

export function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-16 text-center">
      <p className="text-4xl">⚠️</p>
      <h2 className="font-semibold text-red-800">{title}</h2>
      <p className="text-sm text-red-600">กรุณาลองใหม่อีกครั้ง</p>
      <Button variant="danger" onClick={onRetry}>
        ลองอีกครั้ง
      </Button>
    </div>
  );
}

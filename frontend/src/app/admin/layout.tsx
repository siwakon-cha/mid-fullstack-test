export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">
          ADMIN
        </span>
        จัดการระบบ
      </div>
      {children}
    </div>
  );
}

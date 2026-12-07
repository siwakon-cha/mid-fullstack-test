import Form from "next/form";

export function SearchForm({ defaultValue }: { defaultValue?: string }) {
  return (
    <Form action="/events" className="flex w-full gap-2 sm:w-auto">
      <input
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="ค้นหาชื่ออีเวนต์..."
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:w-64"
      />
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        ค้นหา
      </button>
    </Form>
  );
}

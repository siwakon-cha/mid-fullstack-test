import { render, screen } from "@testing-library/react";
import { SearchForm } from "@/components/search-form";

describe("<SearchForm>", () => {
  it("ส่งคำค้นหาไปที่ /events?q=... (GET form ใช้ได้แม้ JS ยังไม่โหลด)", () => {
    render(<SearchForm />);
    const input = screen.getByRole("searchbox");
    expect(input).toHaveAttribute("name", "q");
    expect(input.closest("form")).toHaveAttribute("action", "/events");
    expect(screen.getByRole("button", { name: "ค้นหา" })).toBeInTheDocument();
  });

  it("ค้างคำค้นหาเดิมไว้ในช่อง", () => {
    render(<SearchForm defaultValue="jazz" />);
    expect(screen.getByRole("searchbox")).toHaveValue("jazz");
  });
});

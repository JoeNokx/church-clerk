import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Textarea from "./index.jsx";

describe("Textarea", () => {
  it("forwards props and defaults to 3 rows", async () => {
    const onChange = vi.fn();
    render(<Textarea aria-label="notes" onChange={onChange} />);
    const el = screen.getByLabelText("notes");
    expect(el).toHaveAttribute("rows", "3");
    await userEvent.type(el, "hello");
    expect(el).toHaveValue("hello");
  });

  it("honours a custom rows value", () => {
    render(<Textarea rows={6} data-testid="ta" />);
    expect(screen.getByTestId("ta")).toHaveAttribute("rows", "6");
  });
});

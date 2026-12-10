import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Input from "./index.jsx";

describe("Input", () => {
  it("forwards native props", async () => {
    const onChange = vi.fn();
    render(<Input placeholder="Full name" aria-label="name" onChange={onChange} />);
    const input = screen.getByLabelText("name");
    expect(input).toHaveAttribute("placeholder", "Full name");
    await userEvent.type(input, "Jane");
    expect(onChange).toHaveBeenCalled();
    expect(input).toHaveValue("Jane");
  });

  it("honours type and disabled", () => {
    render(<Input type="password" disabled data-testid="pwd" />);
    const input = screen.getByTestId("pwd");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toBeDisabled();
  });

  it("merges className overrides", () => {
    render(<Input className="border-red-300" data-testid="in" />);
    const cls = screen.getByTestId("in").className;
    expect(cls).toContain("border-red-300");
    expect(cls).toContain("w-full");
  });
});

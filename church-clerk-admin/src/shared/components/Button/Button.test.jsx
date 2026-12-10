import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Button from "./index.jsx";

describe("Button", () => {
  it("renders children", () => {
    render(<Button>Save changes</Button>);
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("applies the primary variant by default", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button").className).toContain("bg-blue-600");
  });

  it.each([
    ["secondary", "bg-white"],
    ["danger", "bg-red-600"],
    ["dangerSoft", "bg-red-50"],
    ["ghost", "bg-transparent"],
  ])("applies the %s variant", (variant, expected) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole("button").className).toContain(expected);
  });

  it("keeps a 44px mobile touch target in every size", () => {
    for (const size of ["sm", "md", "lg"]) {
      render(<Button size={size}>{size}</Button>);
      expect(screen.getByRole("button", { name: size }).className).toContain("h-[44px]");
    }
  });

  it("fires onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not fire onClick when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Go
      </Button>
    );
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("shows loadingText and disables while loading", () => {
    render(<Button loading loadingText="Saving…">Save</Button>);
    const btn = screen.getByRole("button");
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent("Saving…");
  });

  it("merges a custom className instead of dropping base styles", () => {
    render(<Button className="w-full text-orange-600">Go</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("w-full");
    expect(cls).toContain("text-orange-600");
    expect(cls).toContain("bg-blue-600");
  });
});

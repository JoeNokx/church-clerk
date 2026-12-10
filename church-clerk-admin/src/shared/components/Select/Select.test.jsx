import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Select from "./index.jsx";

describe("Select", () => {
  it("renders option children and forwards value", async () => {
    const onChange = vi.fn();
    render(
      <Select aria-label="role" onChange={onChange} defaultValue="member">
        <option value="member">Member</option>
        <option value="admin">Admin</option>
      </Select>
    );
    const select = screen.getByLabelText("role");
    expect(select).toHaveValue("member");
    await userEvent.selectOptions(select, "admin");
    expect(onChange).toHaveBeenCalled();
    expect(select).toHaveValue("admin");
  });

  it("applies shared field styling and merges className", () => {
    render(<Select className="border-red-300" data-testid="sel" />);
    const cls = screen.getByTestId("sel").className;
    expect(cls).toContain("w-full");
    expect(cls).toContain("border-red-300");
  });

  it("lets a className width override the base w-full", () => {
    render(<Select className="w-40" data-testid="sel" />);
    const cls = screen.getByTestId("sel").className;
    expect(cls).toContain("w-40");
    expect(cls).not.toContain("w-full");
  });
});

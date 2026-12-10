import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Table, { THead, Th, TBody, Tr, Td } from "./index.jsx";

function BasicTable({ onRowClick, sticky = false } = {}) {
  return (
    <Table>
      <THead>
        <Th sticky={sticky}>Name</Th>
        <Th>Status</Th>
      </THead>
      <TBody>
        <Tr onClick={onRowClick}>
          <Td sticky={sticky}>Alice</Td>
          <Td>Active</Td>
        </Tr>
      </TBody>
    </Table>
  );
}

describe("Table family", () => {
  it("renders a semantic table structure", () => {
    render(<BasicTable />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Alice" })).toBeInTheDocument();
  });

  it("wraps the table in a horizontal scroll container for mobile", () => {
    render(<BasicTable />);
    const wrapper = screen.getByRole("table").parentElement;
    expect(wrapper.className).toContain("overflow-x-auto");
  });

  it("fires row onClick and marks the row clickable", async () => {
    const onRowClick = vi.fn();
    render(<BasicTable onRowClick={onRowClick} />);
    const row = screen.getByRole("cell", { name: "Alice" }).closest("tr");
    expect(row.className).toContain("cursor-pointer");
    await userEvent.click(row);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it("pins columns when sticky is set", () => {
    render(<BasicTable sticky />);
    expect(screen.getByRole("columnheader", { name: "Name" }).className).toContain("sticky");
    expect(screen.getByRole("cell", { name: "Alice" }).className).toContain("sticky");
  });

  it("supports the compound component API", () => {
    render(
      <Table>
        <Table.Head>
          <Table.Th>H</Table.Th>
        </Table.Head>
        <Table.Body>
          <Table.Tr>
            <Table.Td>C</Table.Td>
          </Table.Tr>
        </Table.Body>
      </Table>
    );
    expect(screen.getByRole("columnheader", { name: "H" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "C" })).toBeInTheDocument();
  });
});

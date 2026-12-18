import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { StatusProject } from "@/agent/status";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { type ProjectChoice, ProjectPicker } from "./project-picker";

const copy = getBillingCopy("en");

const smart: StatusProject = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Smart Shopping",
  packageCode: "smart",
  designsLeft: 2,
  rooms: ["Living room"],
  roomsLeft: 0,
};
const complete: StatusProject = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Complete Home",
  packageCode: "complete",
  designsLeft: 10,
  rooms: ["Kitchen"],
  roomsLeft: 4,
};

function Harness({ projects, onChange }: { projects: StatusProject[]; onChange?: (c: ProjectChoice) => void }) {
  const [value, setValue] = useState<ProjectChoice>(null);
  return (
    <ProjectPicker
      projects={projects}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
      copy={copy}
    />
  );
}

describe("ProjectPicker", () => {
  it("is not shown without projects", () => {
    const { container } = render(<Harness projects={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("is not shown when no project has designs left", () => {
    const { container } = render(<Harness projects={[{ ...smart, designsLeft: 0 }]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("starts on a free design and lists only projects with designs left", () => {
    render(<Harness projects={[smart, { ...complete, designsLeft: 0 }]} />);
    const select = screen.getByRole("combobox", { name: copy.picker.label });
    expect(select).toHaveValue("");
    const options = Array.from((select as HTMLSelectElement).options).map((o) => o.textContent);
    expect(options).toEqual([copy.picker.free, "Smart Shopping (2 left)"]);
    expect(screen.queryByLabelText(copy.picker.room)).toBeNull();
  });

  it("chooses a project and its first room", () => {
    const onChange = vi.fn();
    render(<Harness projects={[smart, complete]} onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox", { name: copy.picker.label }), { target: { value: complete.id } });
    expect(onChange).toHaveBeenLastCalledWith({ id: complete.id, room: "Kitchen" });
  });

  it("uses the default room for a project with no rooms yet", () => {
    const onChange = vi.fn();
    render(<Harness projects={[{ ...complete, rooms: [] }]} onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox", { name: copy.picker.label }), { target: { value: complete.id } });
    expect(onChange).toHaveBeenLastCalledWith({ id: complete.id, room: "Room 1" });
  });

  it("lets a new room name be typed while the project has rooms left", () => {
    const onChange = vi.fn();
    render(<Harness projects={[complete]} onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox", { name: copy.picker.label }), { target: { value: complete.id } });
    fireEvent.change(screen.getByLabelText(copy.picker.room), { target: { value: "Bedroom" } });
    expect(onChange).toHaveBeenLastCalledWith({ id: complete.id, room: "Bedroom" });
  });

  it("offers only the existing rooms when the project has no rooms left", () => {
    render(<Harness projects={[smart]} />);
    fireEvent.change(screen.getByRole("combobox", { name: copy.picker.label }), { target: { value: smart.id } });
    const room = screen.getByLabelText(copy.picker.room);
    expect(room.tagName).toBe("SELECT");
    expect(Array.from((room as HTMLSelectElement).options).map((o) => o.value)).toEqual(["Living room"]);
  });

  it("goes back to a free design", () => {
    const onChange = vi.fn();
    render(<Harness projects={[complete]} onChange={onChange} />);
    const select = screen.getByRole("combobox", { name: copy.picker.label });
    fireEvent.change(select, { target: { value: complete.id } });
    fireEvent.change(select, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

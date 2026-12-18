"use client";

import { useId } from "react";
import type { StatusProject } from "@/agent/status";
import type { BillingCopy } from "@/i18n/dictionaries/billing";

/** The paid project a design is made for, and its room; null for a free design. */
export type ProjectChoice = { id: string; room: string } | null;

/**
 * Lets a customer with a paid project make the next design for it. Shown only
 * while payments are on and a project has designs left; otherwise it renders
 * nothing, so the workspace stays as it is.
 */
export function ProjectPicker({
  projects,
  value,
  onChange,
  copy,
}: {
  projects: StatusProject[];
  value: ProjectChoice;
  onChange: (next: ProjectChoice) => void;
  copy: BillingCopy;
}) {
  const id = useId();
  const usable = projects.filter((project) => project.designsLeft > 0);
  if (usable.length === 0) {
    return null;
  }
  const chosen = value === null ? undefined : usable.find((project) => project.id === value.id);

  const pick = (projectId: string) => {
    const project = usable.find((p) => p.id === projectId);
    onChange(project ? { id: project.id, room: project.rooms[0] ?? copy.defaultRoom } : null);
  };

  return (
    <div className="ws-field" data-testid="project-picker">
      <label htmlFor={`${id}-project`} className="ws-field-label">
        {copy.picker.label}
      </label>
      <select
        id={`${id}-project`}
        className="ws-input ws-select"
        value={chosen?.id ?? ""}
        onChange={(event) => pick(event.target.value)}
      >
        <option value="">{copy.picker.free}</option>
        {usable.map((project) => (
          <option key={project.id} value={project.id}>
            {copy.picker.project(project.name, project.designsLeft)}
          </option>
        ))}
      </select>

      {chosen && value !== null ? (
        <>
          <label htmlFor={`${id}-room`} className="ws-field-label">
            {copy.picker.room}
          </label>
          {chosen.roomsLeft > 0 ? (
            <>
              <input
                id={`${id}-room`}
                className="ws-input"
                list={`${id}-rooms`}
                maxLength={60}
                value={value.room}
                aria-describedby={`${id}-room-hint`}
                onChange={(event) => onChange({ id: chosen.id, room: event.target.value })}
              />
              <datalist id={`${id}-rooms`}>
                {chosen.rooms.map((room) => (
                  <option key={room} value={room} />
                ))}
              </datalist>
              <p id={`${id}-room-hint`} className="ws-field-hint">
                {copy.picker.roomHint}
              </p>
            </>
          ) : (
            <>
              <select
                id={`${id}-room`}
                className="ws-input ws-select"
                value={value.room}
                aria-describedby={`${id}-room-hint`}
                onChange={(event) => onChange({ id: chosen.id, room: event.target.value })}
              >
                {chosen.rooms.map((room) => (
                  <option key={room} value={room}>
                    {room}
                  </option>
                ))}
              </select>
              <p id={`${id}-room-hint`} className="ws-field-hint">
                {copy.picker.noNewRooms}
              </p>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

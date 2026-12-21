"use client";

import { type ReactNode, useId } from "react";
import type { Locale } from "@/i18n/locales";
import { roomTypes } from "@/tools/room-types";
import type { ControlId, ToolDefinition, ToolSettings } from "@/tools/types";
import { BudgetControl } from "./budget-control";
import { RequirementsBox } from "./requirements-box";
import { StylePicker } from "./style-picker";
import type { WorkspaceLabels } from "./types";

const markets = ["GB", "DE"] as const;

/**
 * The brief: the controls a tool declares, in the tool's order, and no
 * others. Their values are sent to the agent with every message.
 */
export function ControlsPanel({
  tool,
  settings,
  onChange,
  locale,
  labels,
  marketNote = null,
}: {
  tool: Pick<ToolDefinition, "controls">;
  settings: ToolSettings;
  onChange: (settings: ToolSettings) => void;
  locale: Locale;
  labels: WorkspaceLabels["brief"];
  /** Said under the market when the visitor's country has no market of its own. */
  marketNote?: string | null;
}) {
  const id = useId();

  const controls: Record<ControlId, () => ReactNode> = {
    market: () => (
      <>
        <span id={`${id}-market`} className="ws-field-label">
          {labels.market}
        </span>
        <div role="radiogroup" aria-labelledby={`${id}-market`} className="ws-segments">
          {markets.map((market) => (
            <label key={market} className="ws-segment" data-checked={settings.market === market}>
              <input
                type="radio"
                className="sr-only"
                name={`${id}-market`}
                value={market}
                checked={settings.market === market}
                aria-label={labels.markets[market]}
                onChange={() => onChange({ ...settings, market })}
              />
              <span aria-hidden="true">{labels.marketsShort[market]}</span>
            </label>
          ))}
        </div>
        {marketNote === null ? null : <p className="ws-field-hint">{marketNote}</p>}
      </>
    ),
    roomType: () => (
      <>
        <label htmlFor={`${id}-room`} className="ws-field-label">
          {labels.roomType}
        </label>
        <select
          id={`${id}-room`}
          className="ws-input ws-select"
          value={settings.roomType ?? ""}
          onChange={(event) =>
            onChange({ ...settings, roomType: event.target.value === "" ? null : event.target.value })
          }
        >
          <option value="">{labels.roomTypeNone}</option>
          {/* The value is the English name, which the agent is given; the label is the page's. */}
          {roomTypes.map((room) => (
            <option key={room} value={room}>
              {labels.roomTypes[room]}
            </option>
          ))}
        </select>
      </>
    ),
    style: () => (
      <StylePicker
        value={settings.style}
        locale={locale}
        onChange={(style) => onChange({ ...settings, style })}
        labels={labels}
      />
    ),
    budget: () => (
      <BudgetControl
        market={settings.market}
        value={settings.budget.max}
        onChange={(max) => onChange({ ...settings, budget: { max } })}
        locale={locale}
        labels={labels}
      />
    ),
    requirements: () => (
      <RequirementsBox
        value={settings.requirements}
        onChange={(requirements) => onChange({ ...settings, requirements })}
        labels={labels}
      />
    ),
  };

  return (
    <div className="ws-controls">
      {tool.controls.map((control) => (
        <div key={control} data-testid="control" data-control={control} className="ws-field">
          {controls[control]()}
        </div>
      ))}
    </div>
  );
}

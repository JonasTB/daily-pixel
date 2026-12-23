import type { CSSProperties } from "react";
import type { ScenarioId } from "../day";

export interface Slot {
  key: number;
  /** Null leaves the position on the timeline, marked as unavailable. */
  temperature: number | null;
  scenario?: ScenarioId;
}

interface Props {
  slots: readonly Slot[];
  index: number;
  /** Short text on the marker and full text for assistive technology. */
  label: string;
  valueText: string;
  onSelect: (index: number) => void;
}

/** Temperature bars with a slider on top; one position per slot. */
export function Timeline({ slots, index, label, valueText, onSelect }: Props) {
  const temperatures = slots.flatMap(({ temperature }) => temperature ?? []);
  const coldest = Math.min(...temperatures);
  const range = Math.max(...temperatures) - coldest || 1;

  return (
    <div className="timeline" style={{ "--slots": slots.length } as CSSProperties}>
      <div className="bars" aria-hidden="true">
        {slots.map(({ key, temperature, scenario }, position) => (
          <span
            key={key}
            className={`bar${position === index ? " current" : ""}${temperature === null ? " missing" : ""}`}
            data-scenario={scenario}
            style={{ height: `${temperature === null ? 30 : 30 + (70 * (temperature - coldest)) / range}%` }}
          />
        ))}
      </div>
      <div className="marker" style={{ "--at": (index + 0.5) / slots.length } as CSSProperties} aria-hidden="true">
        <span>{label}</span>
      </div>
      <input
        type="range"
        min={0}
        max={slots.length - 1}
        value={index}
        onChange={(event) => onSelect(Number(event.target.value))}
        aria-label="Horário"
        aria-valuetext={valueText}
      />
    </div>
  );
}

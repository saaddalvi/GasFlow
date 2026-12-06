"use client";

import type { Bill, Gas } from "@gasflow/shared";
import { buttonStyles } from "./button-styles";
import { Field, SelectField } from "./fields";

/** A line of a dispatch bill as it stands on a form, whatever has been filled in so far. */
export interface DispatchFormLine {
  /** Stays with the line when others are removed. */
  key: number;
  gasId: string;
  /** What goes out filled. Blank for none. */
  filled: string;
  /** What comes back empty. Blank for none. */
  empty: string;
  /**
   * Set on a line the form filled in by itself, which may be left as it is and is
   * then not part of the bill. Changing the line makes it like any other.
   */
  optional?: boolean;
}

export function blankDispatchLine(key: number): DispatchFormLine {
  return { key, gasId: "", filled: "", empty: "" };
}

/**
 * The lines of a saved dispatch bill, as a form starts with them to be corrected:
 * what it sent filled, with each gas's empties on its first line, or on a line of
 * their own if it sent none of that gas.
 */
export function asDispatchFormLines({ lines, empties }: Pick<Bill, "lines" | "empties">) {
  const formLines: DispatchFormLine[] = lines.map(({ gas, quantity }, index) => ({
    key: index + 1,
    gasId: gas.id,
    filled: String(quantity),
    empty: "",
  }));
  for (const { gas, empty } of empties?.gases ?? []) {
    const line = formLines.find((other) => other.gasId === gas.id);
    if (line) {
      line.empty = String(empty);
    } else {
      formLines.push({
        ...blankDispatchLine(formLines.length + 1),
        gasId: gas.id,
        empty: String(empty),
      });
    }
  }
  return formLines.length > 0 ? formLines : [blankDispatchLine(1)];
}

/** A key that none of these lines has. */
export function nextDispatchKey(lines: DispatchFormLine[]): number {
  return Math.max(0, ...lines.map((line) => line.key)) + 1;
}

/** A quantity as typed, where blank is none. Anything else not a number is left for the check to refuse. */
function quantityOf(typed: string): number {
  return typed.trim() === "" ? 0 : Number(typed);
}

/** The lines the dispatch bill is to have, as a request carries them, yet to be checked. */
export function asNewDispatchLines(lines: DispatchFormLine[]) {
  return lines
    .filter((line) => !line.optional)
    .map(({ gasId, filled, empty }) => ({
      gasId,
      filled: quantityOf(filled),
      empty: quantityOf(empty),
    }));
}

/** What the lines send and take back, counting only quantities the bill could be saved with. */
export function totalDispatchLines(lines: DispatchFormLine[]) {
  const count = (typed: string) => {
    const quantity = quantityOf(typed);
    return Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
  };
  const filled = lines.reduce((sum, line) => sum + count(line.filled), 0);
  const empty = lines.reduce((sum, line) => sum + count(line.empty), 0);
  return { filled, empty, total: filled + empty };
}

/** The lines of a dispatch bill, with the ways to change, remove and add them. */
export function DispatchLineList({
  lines,
  onChange,
  gases,
  children,
}: {
  lines: DispatchFormLine[];
  onChange: (lines: DispatchFormLine[]) => void;
  gases: Gas[];
  /** Further buttons, beside the one that adds a line. */
  children?: React.ReactNode;
}) {
  return (
    <>
      <ol className="clear-left space-y-3">
        {lines.map((line, index) => (
          <li key={line.key}>
            <DispatchLineFields
              line={line}
              position={index + 1}
              gases={gases}
              onChange={(changed) =>
                onChange(
                  lines.map((other) =>
                    other.key === line.key ? { ...changed, optional: false } : other,
                  ),
                )
              }
              onRemove={
                lines.length > 1
                  ? () => onChange(lines.filter((other) => other.key !== line.key))
                  : undefined
              }
            />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange([...lines, blankDispatchLine(nextDispatchKey(lines))])}
          className={buttonStyles.secondary}
        >
          + Add line
        </button>
        {children}
      </div>
    </>
  );
}

/** The gas, filled quantity and empty returned quantity of one line, and the way to remove it. */
function DispatchLineFields({
  line,
  position,
  gases,
  onChange,
  onRemove,
}: {
  line: DispatchFormLine;
  /** The line's place on the form, counted from 1. */
  position: number;
  gases: Gas[];
  onChange: (line: DispatchFormLine) => void;
  /** Left out when the line cannot be removed. */
  onRemove?: () => void;
}) {
  return (
    // Two columns on a phone, so that what is chosen can be read. All of them may
    // shrink below their contents, so as to fit.
    <fieldset className="grid min-w-0 grid-cols-2 items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
      <legend className="sr-only">Line {position}</legend>
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <SelectField
          label="Gas"
          required
          value={line.gasId}
          onChange={(event) => onChange({ ...line, gasId: event.target.value })}
        >
          <option value="">Choose a gas</option>
          {gases.map((gas) => (
            <option key={gas.id} value={gas.id}>
              {gas.name}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="min-w-0">
        <Field
          label="Filled"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={line.filled}
          onChange={(event) => onChange({ ...line, filled: event.target.value })}
        />
      </div>
      <div className="min-w-0">
        <Field
          label="Empty returned"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={line.empty}
          onChange={(event) => onChange({ ...line, empty: event.target.value })}
        />
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={!onRemove}
        className={`${buttonStyles.secondary} col-span-2 justify-self-start sm:col-span-1`}
      >
        Remove<span className="sr-only"> line {position}</span>
      </button>
    </fieldset>
  );
}

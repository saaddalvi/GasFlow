import { Field } from "@/components/fields";
import { formatDate, formatDateInFull } from "@/lib/dates";

/**
 * A bill's date, spelled out underneath to check against the paper. One later than
 * today is pointed out, though it can still be saved.
 */
export function BillDateField({
  startDate,
  today,
  value,
  onChange,
}: {
  startDate: string;
  today: string;
  value: string;
  onChange: (date: string) => void;
}) {
  return (
    <div>
      <Field
        label="Date"
        type="date"
        required
        min={startDate}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        hint={`Records begin on ${formatDate(startDate)}.`}
      />
      <div aria-live="polite">
        {value && (
          <p className="mt-1 text-sm font-medium">
            {value === today && "Today, "}
            {formatDateInFull(value)}
          </p>
        )}
        {value > today && (
          <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            This date is in the future. Check it before saving.
          </p>
        )}
      </div>
    </div>
  );
}

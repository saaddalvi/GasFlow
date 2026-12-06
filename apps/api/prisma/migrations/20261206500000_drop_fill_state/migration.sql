-- Fill state is no longer recorded (ADR 0003). With refills off the app, it cannot
-- tell filled cylinders from empty ones, so a bill line is a gas and a quantity and
-- the shop is counted by gas alone. No check or index names the column or the type,
-- and no count changes: the shop's total of a gas is the sum over its old fill states.

ALTER TABLE "bill_lines" DROP COLUMN "fill_state";
DROP TYPE "fill_state";

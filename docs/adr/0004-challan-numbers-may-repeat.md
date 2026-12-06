# Let a challan number repeat, with no confirmation

Staff copy the challan number by hand from the printed booklet, and the booklet's numbers are numeric and eventually come round again. GasFlow used to keep challan numbers unique among posted dispatch bills for all time, so a genuine repeat could not be entered. Now a repeat is allowed with no warning, confirmation or refusal, on a new bill and on a correction. The database's unique index on challan number is dropped, leaving a plain index, and the bill ledger no longer looks for other bills with the same number. A request that still sends the old "repeat confirmed" flag succeeds and the flag is ignored.

We did not know how long the booklet takes to repeat, so we rejected a rule that depends on the gap: unique within a financial year, or a booklet field typed at the counter. We rejected blocking repeats outright because the booklet is the agency's own record and the app must follow it. We rejected asking staff to confirm a repeat because the business does not want the extra step.

## Consequences

The database no longer guarantees unique challan numbers. A mistyped number that happens to match an old bill saves with no hint at all, and the business accepts this. Nothing may identify a bill by its challan number alone: returns already point to their challan by id, and anything new must do the same.

# Let a challan number repeat, with staff confirming

Staff copy the challan number by hand from the printed booklet, and the booklet's numbers are numeric and eventually come round again. GasFlow used to keep challan numbers unique among posted dispatch bills for all time, so a genuine repeat could not be entered. Now a repeat is allowed when staff confirm it. If the number is already on a posted dispatch bill, the form shows that bill's date and customer, and the bill saves only once staff say it is a genuine repeat. The API enforces this: it rejects a repeat unless the request carries the confirmation, and the database's unique index on challan number is dropped in favour of that check in the bill ledger. Correcting a bill's number follows the same rule. Cancelled bills never count as using a number. Wherever a bill is called "Challan 1234", its date is added when more than one posted bill shares the number.

We did not know how long the booklet takes to repeat, so we rejected a rule that depends on the gap: unique within a financial year, or a booklet field typed at the counter. We rejected blocking repeats outright because the booklet is the agency's own record and the app must follow it.

## Consequences

The database no longer guarantees unique challan numbers. A mistyped number that happens to match an old bill can be saved if staff confirm it, so the confirmation has to show the earlier bill clearly. Nothing may identify a bill by its challan number alone: returns already point to their challan by id, and anything new must do the same.

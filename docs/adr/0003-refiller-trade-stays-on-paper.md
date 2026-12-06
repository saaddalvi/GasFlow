# Keep the refiller trade on paper, outside the app

The agency has one refiller and keeps count of the cylinders it sends there and gets back in a paper book, which it wants to go on doing. So GasFlow no longer has refillers or suppliers as parties, nor bills for sending cylinders to a refiller or taking them back. Cylinders away at the refiller count as at the shop. Because refilling is no longer recorded, the app cannot tell filled cylinders at the shop from empty ones, so it stops recording fill state at all and counts the shop's cylinders by gas alone. New bills are dispatches unless an admin adds or writes off cylinders on a page of its own. Existing refiller and supplier parties and their bills, all dummy data, were deleted rather than hidden.

## Consequences

The app cannot say how many cylinders are at the refiller, nor how many at the shop are ready to dispatch; the paper book answers that. Tracking a refiller again would mean bringing back the party type, its bills and fill state, with no old data to start from.

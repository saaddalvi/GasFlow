# Group customers by company, over one shared shop

The client turned out to run several businesses, each with its own customers, and wants to work in one at a time. So every customer now belongs to exactly one company, and staff see only the current company's customers, bills and customer figures. This partly supersedes ADR 0002: there is still one client and one installation, but no longer one business in it.

A company is a grouping, not a tenant. All companies send out cylinders from one pile, so the shop, its stock, added cylinders and write-offs from the shop belong to none of them. Gases, the start date, the overdue limit and staff are shared too, and any staff member may open any company.

Only the party records its company. A bill's company is worked out from the customer it names, because a second copy on the bill could come to disagree with it. We rejected separate stock per company because the cylinders are not kept apart in reality. We rejected Clerk Organizations because nobody is to be kept out of a company.

## Consequences

One company's figures don't account for every cylinder, so the stock report has to count other companies' customers for its total to be true, and the day ledger covers the whole shop whichever company is chosen. A customer of two companies is two parties, with nothing linking them. A party can't change company once a bill names it, as its past bills would move with it.

Requests that list or report must name a company, and one that doesn't is refused rather than answered for all of them. Keeping staff out of a company, or giving each its own stock, would be new work: the first needs permission checks everywhere, and the second needs a shop per company and a way to split the existing count.

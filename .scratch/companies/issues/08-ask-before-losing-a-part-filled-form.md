# 08: Ask before switching away from a part-filled form

**What to build:** Switching company while a form has unsaved entries asks first, and keeps everything typed if the person decides to stay. Nothing in the app tracks unsaved entries yet, so the forms begin to report them. See `.scratch/companies/spec.md`.

**Blocked by:** 07

**Status:** done

- [x] Switching asks first on the new bill, correct bill, add or write off cylinders, opening stock and party forms once anything has been changed, chosen lines and customers included.
- [x] Staying leaves every entry as it was. Going on discards them and switches.
- [x] A form that is untouched, or has just been saved, doesn't ask.
- [x] A form in an open dialog counts too.
- [x] Other ways of leaving a page behave as they do today.

## Comments

- From the review of ticket 07: switching while a save is still being sent may be lost, as going to the saved record can discard the switch. Nothing is mislabelled, since the top bar then shows that record's company. Not seen happening, only read in Next.js's code. The switcher could wait for the save, or ask.
- That is settled by waiting: no company can be chosen while a form is being saved, until it is refused or the saved record is on screen. That holds even if the form is left before the answer comes.
- A form counts as changed while its fields differ from how it opened, so something typed and taken out again doesn't ask. A form in a box that was cancelled doesn't count, as it starts afresh when next opened.
- Pages that switching leaves as they are, such as Gases, never ask, as nothing on them is lost.
- An open box covers the top bar, so nobody can switch from under one by mouse or keyboard. It is counted all the same, and tested.
- The reason and notes for cancelling a bill count too, though that form isn't in the list above. Losing them unasked would surprise anyone the other forms had asked.
- Checked in headless Chrome with sign-in replaced by a stand-in, on a production build and a database of its own: each form untouched and changed, staying by Escape, going on, a slow save, leaving by a link, and 375 and 1280 pixels wide. Not checked with real Clerk accounts, or in other browsers.
- A known limit, from reading the code and not seen happening: a form is taken to open as it is once the page is ready. Text typed before that, or put back by the browser on a reload, may not count as a change.
- From the review: the question goes if the page changes under it, and notes a colleague adds no longer turn up in a correction already open, which would have asked about a form nobody touched. The browser check above was made again after these changes, with cancelling a bill, going back under the question, and leaving a form while it is being saved.

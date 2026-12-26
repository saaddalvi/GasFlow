# 08: Ask before switching away from a part-filled form

**What to build:** Switching company while a form has unsaved entries asks first, and keeps everything typed if the person decides to stay. Nothing in the app tracks unsaved entries yet, so the forms begin to report them. See `.scratch/companies/spec.md`.

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] Switching asks first on the new bill, correct bill, add or write off cylinders, opening stock and party forms once anything has been changed, chosen lines and customers included.
- [ ] Staying leaves every entry as it was. Going on discards them and switches.
- [ ] A form that is untouched, or has just been saved, doesn't ask.
- [ ] A form in an open dialog counts too.
- [ ] Other ways of leaving a page behave as they do today.

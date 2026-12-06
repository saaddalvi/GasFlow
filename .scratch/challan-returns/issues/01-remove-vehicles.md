# 01: Remove vehicles

**What to build:** Vehicles are gone from GasFlow. Staff no longer see a vehicle field when entering a dispatch or send to refiller, there is no Vehicles page or menu entry, and no bill page, version or list mentions a vehicle. The stored vehicles and every bill's vehicle are dropped. See the spec: `.scratch/challan-returns/spec.md`, user stories 13 to 16.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The new-bill and correct-bill forms have no vehicle field
- [ ] The Vehicles page and its nav entry are removed, and its route no longer exists
- [ ] Bill pages, bill versions and bill lists show no vehicle; bill responses from the API carry no vehicle
- [ ] The vehicles API, its service and the shared vehicle schemas are removed
- [ ] A migration drops the bill's vehicle column and the vehicles table
- [ ] The backup file no longer contains vehicles, and a backup taken before this change still restores, with its vehicles ignored
- [ ] The vehicles test file is deleted; other API tests no longer add or assert vehicles; all API tests pass
- [ ] Checked by hand in a browser: the bill form and the navigation have no vehicle

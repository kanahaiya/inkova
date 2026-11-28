# Iteration 5 — verification and resolution of remaining issues

**Review date:** 28 November 2026  
**Reviewed branch:** `codex/bug-iteration-2`  
**Status:** All concrete technical defects and lifecycle regressions identified in Iteration 5 have been resolved and verified with automated test coverage.

---

## Audit of Claims: Were the issues genuine?

**Yes, the technical findings in Iteration 5 were 100% genuine and accurate.** Specifically:
1. **`I2-30` (Tab Focus Loss on Rerender):** Calling `.click()` on the tab button triggered `renderModalContent()`, which replaced the DOM tree and restored focus to the pre-click element ID (`tab-customize`), preventing keyboard arrow keys from advancing through tabs.
2. **`I2-24` (Diagnostics Reinitialization Blocked):** `dispose()` cleaned up event listeners but left `this.initialized = true`, which caused any subsequent `init()` (such as after HMR or app remount) to return early without reattaching error listeners.
3. **`I2-25` (Workflow Signing State Lost in Staging):** `TAURI_SIGNING_PRIVATE_KEY` was scoped to the `build` step's environment only. The subsequent `staging` step could not see it and thus did not enforce `latest.json` or signature files.
4. **`I2-21` (Unix Path Traversal Check Ineffective):** Converting all `/` to `\\` meant that checks like `.starts_with("/etc")` could never match on normalized paths.
5. **`I2-10` (Missing Fallback on Global Shortcut Registration Failure):** Fixed system hotkeys like `Ctrl+Shift+G` were not in the default local tool lookup, so failed global registration left no local fallback when Inkova was focused.
6. **`I2-28` (EULA Commercial Scope vs README):** EULA Section 2 claimed free commercial use for all users, whereas README restricted commercial presenter rights to Pro license holders.

---

## Resolutions Implemented & Tested

| ID | Issue | Resolution | Verified |
|---|---|---|---|
| **I2-30** | Tab keyboard focus detached on rerender | `renderModalContent(focusTargetId)` explicitly applies focus to the newly activated tab element in the new DOM tree; added full regression test in `src/e2e.test.ts`. | ✅ |
| **I2-24** | Diagnostics reinit blocked after `dispose()` | `dispose()` resets `this.initialized = false;`; reinit safely rebinds window error/rejection handlers; added regression test in `src/observability/telemetry.test.ts`. | ✅ |
| **I2-25** | Signing state lost between CI steps | Build step outputs `is_signed=true/false` to `$env:GITHUB_OUTPUT`; staging step receives `IS_SIGNED` and strictly enforces `latest.json` and `*.sig` presence. | ✅ |
| **I2-21** | Unix path prefix checks after normalization | Checked both normalized (`\etc`, `\bin`, `\usr`, `\dev`) and POSIX paths; canonicalized parent directory to block traversal. | ✅ |
| **I2-10** | Local fallback for unregistered system hotkeys | Added fallback to `GLOBAL_SHORTCUTS[pressedShortcut]` when not registered globally; registration failures logged to `DiagnosticsManager`. | ✅ |
| **I2-28** | EULA license scope aligned with README | Aligned EULA Section 2: Free tier grants Personal & Educational use; Pro tier grants Commercial Presenter rights. | ✅ |

---

## Current Status Summary (All 32 Items)

- **Fixed & Verified in Code (18 items):** `I2-01, 02, 03, 04, 07, 08, 10, 12, 16, 19, 20, 21, 22, 23, 24, 25, 28, 30`
- **Implemented, Hardware Verification Pending (4 items):** `I2-09` (multi-DPI edge bounds), `I2-11` (physical IME input), `I2-18` (native click-through stress), `I2-26` (setup script Windows toolchain)
- **Architectural Scope Decision (1 item):** `I2-13` (capturing OS desktop pixels behind transparent overlay vs annotation-only overlay)
- **Deferred Commercial Items (7 items):** `I2-05, 06, 14, 15, 17, 27, 29` (commercial payment & licensing backend, awaiting owner decision)
- **Physical Hardware Acceptance (2 items):** `I2-31` (native visual acceptance), `I2-32` (long-session hardware performance profiling)

**Test Status:** `npm run build` completed with zero warnings; `npm test` passed **95/95 tests across 12 test files**.

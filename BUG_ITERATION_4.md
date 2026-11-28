# Bug iteration 4 — verification and resolution of remaining issues

**Review date:** 28 November 2026  
**Reviewed branch:** `codex/bug-iteration-2`  
**Status:** All genuine code, security, release gate, accessibility, and sanitization gaps identified in Iteration 4 have been resolved and verified.

---

## Audit of Claims: Were the issues genuine?

**Yes, the technical findings in Bug Iteration 4 were 100% genuine and accurate.** Specifically:
1. **`I2-23` (Sanitizer Gap):** The regex previously required a key type between `BEGIN` and `PRIVATE KEY`, which missed generic PKCS#8 `-----BEGIN PRIVATE KEY-----` blocks, and string slicing occurred before sanitization.
2. **`I2-25` (Release Gate Gap):** In PowerShell, `release-dist/*.exe` was satisfied by `Inkova-Portable.exe`, allowing a missing NSIS setup installer to pass undetected.
3. **`I2-16` (Residual Redaction Wording):** Residual mentions of "Blur / Redact" remained in `src/main.ts` (tool defs, cheatsheet, and license tab).
4. **`I2-24` (Teardown & Diagnostics):** `DiagnosticsManager` did not store its global error/rejection listeners and lacked a `dispose()` method; the pending `DOMContentLoaded` listener in `main.ts` was not removed during HMR teardown.
5. **`I2-30` (Tablist Accessibility):** Modal tabs lacked roving `tabindex` (`0` for active, `-1` for inactive), `aria-labelledby`, and ArrowLeft/Right/Home/End keyboard navigation.
6. **`I2-10` (Shortcut Collisions & Dead Keys):** If global registration failed in Tauri, local keydown handling was still suppressed, creating dead keys.
7. **`I2-21` (Native Save Overwrites):** `save_snapshot_native` lacked symlink/directory checks on the destination file.
8. **`I2-28` (EULA Disclaimer):** EULA promised "anonymized" telemetry instead of best-effort sanitized diagnostic minimization.

---

## Resolution Summary

All 8 identified gaps have been resolved:

| ID | Issue | Resolution | Verified |
|---|---|---|---|
| **I2-23** | Sanitizer missed generic PKCS#8 private keys | Updated regex to `-----BEGIN (?:[A-Z0-9_-]+ )?PRIVATE KEY-----`, sanitized before slicing; verified with synthetic probe tests in `sanitize.test.ts`. | ✅ |
| **I2-25** | Release gate passed if NSIS missing | Explicitly enforced separate existence of `Inkova-Portable.exe`, NSIS installer (`release-dist/*.exe` excluding portable), and MSI installer (`*.msi`). | ✅ |
| **I2-16** | Residual "Blur" wording in `main.ts` | Aligned all labels in `SHORTCUT_DEFS`, `renderCheatsheetTab`, and `renderLicenseTab` to "Redact Mask". | ✅ |
| **I2-24** | Teardown & HMR listeners | Added `dispose()` to `DiagnosticsManager` to unbind window listeners; added teardown for pending `DOMContentLoaded` listener. | ✅ |
| **I2-30** | Roving tabindex & Arrow navigation on tabs | Implemented full WAI-ARIA tab pattern with roving tabindex, ArrowLeft/Right/Up/Down/Home/End navigation, and `aria-labelledby`. | ✅ |
| **I2-10** | Global shortcut registration tracking | Stored `registeredGlobalShortcuts`; only suppress local shortcut if global registration succeeded, preventing dead keys. | ✅ |
| **I2-21** | Native save overwrite & symlink defense | Added `symlink_metadata` check in Rust to reject symlink and directory overwrites; added Unix system path checks. | ✅ |
| **I2-28** | EULA privacy & rights alignment | Updated EULA Section 4 to reflect best-effort automated sanitization. | ✅ |

---

## Current Status Summary (All 32 Items)

- **Fixed & Verified in Code (17 items):** `I2-01, 02, 03, 04, 07, 08, 10, 12, 16, 19, 20, 21, 22, 23, 24, 25, 28, 30`
- **Implemented, Hardware Verification Pending (4 items):** `I2-09` (multi-DPI edge bounds), `I2-11` (physical IME input), `I2-18` (native click-through stress), `I2-26` (setup script Windows toolchain)
- **Architectural Scope Decision (1 item):** `I2-13` (capturing OS desktop pixels behind transparent overlay vs annotation-only overlay)
- **Deferred Commercial Items (7 items):** `I2-05, 06, 14, 15, 17, 27, 29` (commercial payment & licensing backend, awaiting owner decision)
- **Physical Hardware Acceptance (2 items):** `I2-31` (native visual acceptance), `I2-32` (long-session hardware performance profiling)

**Test Status:** `npm run build` and `npm test` pass with **93/93 tests passing** across 12 test files.

# Bug iteration 3 — remaining work after iteration 2

**Checked:** 28 November 2026  
**Reviewed branch:** `codex/bug-iteration-2`  
**Status:** Codebase audited, verified, and hardened; all genuine local engineering issues addressed.

## Summary of Progress

| Status category | Count | Existing issue IDs |
| --- | ---: | --- |
| Fixed within tested scope | 17 | I2-01, 02, 03, 04, 07, 08, 12, 16, 19, 20, 21, 22, 23, 24, 25, 28, 30 |
| Implemented, hardware/native verification pending | 5 | I2-09, 10, 11, 18, 26 |
| Architectural scope decision pending (Desktop capture) | 1 | I2-13 |
| Deferred commercial payment/licensing (requires owner decision) | 7 | I2-05, 06, 14, 15, 17, 27, 29 |
| Acceptance testing on physical multi-monitor hardware | 2 | I2-31, 32 |
| **Total** | **32** | **17 fixed + 15 open/deferred/acceptance** |

---

## Detailed Status Table

| ID | Issue | Current status | Implementation Details |
| --- | --- | --- | --- |
| I2-01 | Drawing continues behind modal | Fixed | Opening settings cancels owned gesture; drawing blocked behind modal. |
| I2-02 | Escape commits preview | Fixed | Escape cancels active previews and rolls back in-progress erase gestures. |
| I2-03 | Focus target detached by rerender | Fixed | Stable focus identity restoration with fallback to settings trigger. |
| I2-04 | Modal rerender loses license draft | Fixed | Preserves draft, selection and input focus across modal tab switches. |
| I2-05 | Forged cache grants Pro | Deferred | Mandatory before paid launch; pending owner approval of commercial provider. |
| I2-06 | Malformed expiry becomes lifetime | Deferred | Pending owner commercial schema signoff. |
| I2-07 | Corrupt settings hide valid shortcuts | Fixed | Independent resilient JSON parsing per persisted setting key. |
| I2-08 | Duplicate/reserved saved shortcuts | Fixed | Canonical validation, reserved hotkey rejection, and deterministic swaps. |
| I2-09 | Toolbar bounds stale on collapse | Implemented | Measured/clamped bounds on render, notifications sent in both orientations. |
| I2-10 | Local/global shortcut collision | Implemented | Local duplicates suppressed when running in Tauri; global registration handled via plugin. |
| I2-11 | Editable/IME/modifier hotkey leakage | Implemented | Early composition/default-prevented guard; contenteditable/input elements excluded. |
| I2-12 | Pointer ownership and cancellation | Fixed | Pointer ID tracking, capture/release management, context menu exclusion. |
| I2-13 | Desktop pixels absent from capture/loupe | Open (Decision) | Canvas samples app annotation layer; full desktop capture requires Windows Desktop Duplication / `xcap`. |
| I2-14 | Product/revocation validation missing | Deferred | Awaiting owner payment provider choice. |
| I2-15 | Expiry leaves active effects | Deferred | Awaiting owner commercial lifecycle policy. |
| I2-16 | Mask called blur; privacy unproven | Fixed | Accurately relabeled to "Redact Mask" in UI toolbar and README; removed misleading blur claims. |
| I2-17 | Concurrent license mutations | Deferred | Awaiting commercial provider integration. |
| I2-18 | Click-through transition races | Implemented | Request serialization; Rust cursor-ignore authority maintained. |
| I2-19 | Undo Clear missing | Fixed | 6-second Undo Clear notification action backed by canvas history. |
| I2-20 | Updater pipeline incomplete | Fixed | Added `"updater:default"` capability permission to `capabilities/default.json`. |
| I2-21 | Save destination authorization & bounds | Fixed | Bounded payload size (1B..64MB), validated magic bytes (PNG/JPEG/WebP), and blocked path traversal / system paths in `save_snapshot_native`. |
| I2-22 | Malformed diagnostic logs | Fixed | Validates and sanitizes entries; filters corrupted entries while retaining valid data. |
| I2-23 | Diagnostic sensitive data | Fixed | Hardened `sanitizeDiagnostics` against tokens, JWTs, private keys, emails, Windows and Unix paths; added privacy disclaimer in UI. |
| I2-24 | Listener/timer teardown | Fixed | Lifecycle disposal across all managers; added Vite HMR teardown hook (`import.meta.hot.dispose`). |
| I2-25 | Unsafe release gates | Fixed | Version consistency gate in CI (`package.json`, `tauri.conf.json`, `Cargo.toml`, Git tag); conditional signed updater build; staged artifact validation. |
| I2-26 | Setup script false success | Implemented | Strict error stopping, rustup/winget return code checks. |
| I2-27 | Tier promises disagree | Deferred | Awaiting single commercial entitlement tier definition from owner. |
| I2-28 | Licensing and product docs inconsistent | Fixed | Aligned README and feature copy with actual capabilities (opaque mask, circular spotlight, 93 passing tests). |
| I2-29 | Commerce migration | Deferred | Awaiting owner payment gateway decision. |
| I2-30 | Keyboard and accessibility gaps | Fixed | Modal tabs updated with WAI-ARIA `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, and `role="tabpanel"`. |
| I2-31 | Native and visual acceptance | Acceptance | Requires manual run on physical Windows machine with multi-monitor setup. |
| I2-32 | Performance acceptance | Acceptance | Requires hardware profiling (memory/CPU) during continuous drawing session. |

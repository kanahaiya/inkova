# Inkova — Final Production Readiness Report

**Date:** 29 November 2026  
**Branch:** `codex/bug-iteration-2`  
**Frontend Build:** `npm run build` (`tsc && vite build`) — **0 errors, 0 warnings**  
**Automated Test Suite:** `npm test` — **105/105 tests passed across 12 files** (browser/happy-dom + mocked Tauri IPC; does not substitute for native Windows execution)

---

## 1. Verdict: Are We Ready for Production?

**Not yet — NO for immediate public/paid launch; YES to run native Windows CI & physical acceptance.**

- **What IS ready:** All **18 local engineering defects (`B01`–`B18`)** identified in `BUG_ITERATION_6.md` have been fixed and covered by permanent regression tests (`B01`–`B12`, `B16`–`B18` in Vitest; `B13`–`B15` in Rust/CI workflow code).
- **Why we are NOT yet certified for production:**
  1. **Native Rust compilation & Windows acceptance (`G01`, `G02`, `G05`):** `cargo` is not installed on `PATH` in this local environment, so `src-tauri/src/lib.rs` (including `B13`, `B14`, and the Rust-owned save dialog) has not yet been compiled or run on Windows.
  2. **Performance benchmarking (`G06`, `P01`–`P04`):** No same-hardware CPU/RAM/frame-latency benchmarks have been measured yet.
  3. **Product scope & sharing verification (`G03`, `G04`):** Annotation-only capture/loupe vs OS desktop capture (`I2-13`/`G03`) and real screen-sharing redaction verification (`G04`) remain pending owner decision/testing.
  4. **Deferred commercial licensing (`L01`–`L05`, `C01`–`C02`):** Mandatory before selling Pro licenses; intentionally deferred per owner instruction.

---

## 2. Status of All 18 Local Bugs (`B01`–`B18`) from `BUG_ITERATION_6.md`

| ID | Priority | Bug Summary | Status | Where Fixed & Verified |
| :--- | :--- | :--- | :--- | :--- |
| **B01** | P1 | `onPointerUp` dropped release coordinates | **Fixed & tested** | `src/main.ts` (`onPointerUp`); `src/e2e.test.ts` |
| **B02** | P1 | Ellipse eraser used average radius instead of ellipse outline | **Fixed & tested** | `src/engine/canvas.ts` (`hitTestStroke`); `src/engine/canvas.test.ts` |
| **B03** | P1 | Line/arrow eraser tested raw drag path instead of rendered endpoints | **Fixed & tested** | `src/engine/canvas.ts` (`hitTestStroke`); `src/engine/canvas.test.ts` |
| **B04** | P2 | Text eraser used single anchor instead of measured pill bounds | **Fixed & tested** | `src/engine/canvas.ts` (`getTextBounds`); `src/engine/canvas.test.ts` |
| **B05** | P1 | Canvas text input committed/cancelled on IME composing Enter/Esc | **Fixed & tested** | `src/main.ts` (`promptTextInput`); `src/e2e.test.ts` |
| **B06** | P2 | Shortcut capture saved IME composing/dead/process keys | **Fixed & tested** | `src/main.ts` (`startListeningForShortcut`); `src/e2e.test.ts` |
| **B07** | P1 | Escape from laser left `cursor: none` and `isLaserToolActive=true` | **Fixed & tested** | `src/main.ts` (calls `updateCursorStyle()`); `src/e2e.test.ts` |
| **B08** | P2 | Space hold/release forced Draw mode when starting in Glass mode | **Fixed & tested** | `src/main.ts` (`preSpaceGlass` save/restore); `src/e2e.test.ts` |
| **B09** | P1 | Toolbar drag lacked pointer-ID ownership | **Fixed & tested** | `src/ui/toolbar.ts` (`initDrag`); `src/ui/integration.test.ts` |
| **B10** | P1 | Collision swap could transfer reserved `ctrl+shift+d` to another tool | **Fixed & tested** | `src/ui/safety.ts`, `src/main.ts`; `src/ui/safety.test.ts` |
| **B11** | P2 | `handleClear` skipped clearing completed laser trails when 0 permanent strokes | **Fixed & tested** | `src/main.ts` (`handleClear`); `src/e2e.test.ts` |
| **B12** | P1 | Closed style/backdrop popovers stayed in tab order/accessibility tree | **Fixed & tested** | `src/ui/toolbar.ts` (`hidden`, `inert`, `aria-hidden`); `src/ui/integration.test.ts` |
| **B13** | P1 | Rust cursor poller could overwrite `set_glass_mode(false)` | **Fixed in Rust (CI/native test pending)** | `src-tauri/src/lib.rs` (`mode_generation` lock check) |
| **B14** | P1 | Concurrent `switch_display` threads could race & errors were discarded | **Fixed in Rust (CI/native test pending)** | `src-tauri/src/lib.rs` (`display_switch_gen` + error propagation) |
| **B15** | P1 | Release manifest paired first `.exe` and first `.sig` independently | **Fixed in workflow (CI test pending)** | `.github/workflows/release.yml` (exact `"$($nsisExe.FullName).sig"` pairing) |
| **B16** | P1 | Concurrent `installAppUpdate()` calls not guarded | **Fixed & tested** | `src/main.ts` (`updateInstallPromise` + disabled button); `src/e2e.test.ts` |
| **B17** | P1 | Overlapping `checkForAppUpdates()` could let stale response overwrite newer | **Fixed & tested** | `src/main.ts` (`updateCheckSeq`); `src/e2e.test.ts` |
| **B18** | P2 | `cancelShortcutListening()` leaked `Lifecycle.cleanups` closures | **Fixed & tested** | `src/main.ts` (stores/calls `captureCleanup`); `src/e2e.test.ts` |

---

## 3. Release Gates & Deferred Items Remaining

- **Acceptance / Scope Gates (`G01`–`G06`):**
  - `G01`: Run `ci.yml` (`cargo check --locked` on `windows-latest`), build installer, verify native save/cancel/overwrite.
  - `G02`: Test live N→N+1 signed update once `TAURI_SIGNING_PRIVATE_KEY` is configured in GitHub Secrets.
  - `G03`: Owner decision — keep current Annotation-Layer loupe/snapshot (`README.md` disclosed) or implement OS desktop capture (`xcap`) in Phase 2.
  - `G04`: Verify full-screen vs single-window sharing redaction behavior on Windows.
  - `G05`: Physical Windows matrix (100–200% DPI, negative-coord monitors, IME, stylus, tray, setup script failure paths).
  - `G06` / `P01`–`P04`: Profile 4K canvas memory, long laser trails, slider persistence, and 25ms native cursor poller overhead on target hardware.
- **Deferred Commercial Items (`L01`–`L05`, `C01`–`C02`):**
  - Signed/authenticated entitlement trust (`L01`), strict expiry schema (`L02`), product/revocation validation (`L03`), active-session expiry transitions (`L04`), serialized activation/deactivation (`L05`), canonical Free/Pro/MIT-vs-EULA terms (`C01`), and payment provider migration (`C02`).

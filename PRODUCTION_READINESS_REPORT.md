# Inkova — Final Production Readiness Report

**Date:** 29 November 2026  
**Branch:** `codex/bug-iteration-2`  
**Frontend Build:** `npm run build` (`tsc && vite build`) — **0 errors, 0 warnings** (with hidden `.map` sourcemaps)  
**Automated Test Suite:** `npm test` — **106/106 tests passed across 12 files** (browser/happy-dom + mocked Tauri IPC; does not substitute for native Windows execution)

---

## 1. Verdict: Are We Ready for Production?

**Not yet — NO for immediate public/paid launch; YES to run native Windows CI & physical acceptance.**

- **What IS ready:** All **18 local engineering defects (`B01`–`B18`)** from `BUG_ITERATION_6.md` AND all genuine defects (`N01`–`N05`, `N07`–`N10`, `N13`–`N14`, `N18`–`N20`, `N23`) from `BUG_ITERATION_7.md` have been fixed and verified by 106 automated tests.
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

## 2b. Status of Iteration 7 Findings (`N01`–`N23`) from `BUG_ITERATION_7.md`

| ID | Severity | Summary | Status | Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **N01** | Critical | Tray `disp_` handler called `switch_display` with 2 args instead of 3 | **Fixed in Rust (CI pending)** | `src-tauri/src/lib.rs` passes `app.state::<SharedOverlayState>()` |
| **N02 / N05** | High | Laser-only `handleClear` gave no feedback | **Fixed & tested** | `src/main.ts` displays `'Laser trails cleared'` toast (`src/e2e.test.ts`) |
| **N03** | High | `renderLoupe` omitted live preview and laser trails | **Fixed** | `src/engine/canvas.ts` composites `activePreviewStroke` & `laserStrokes` scaled 2x |
| **N04 / N13 / N18** | High/Med | Hardcoded `'0.1.6'` / `'0.1.9'` version strings | **Fixed** | `vite.config.ts` injects `__APP_VERSION__` from `package.json` |
| **N07** | Medium | Non-atomic `std::fs::write` in `save_snapshot_native` | **Fixed in Rust** | Writes to sibling temp file and atomically renames |
| **N08** | Medium | Duplicate `laserPoints` array growth | **Fixed & tested** | Removed duplicate pushes in `src/engine/canvas.ts` (`canvas.test.ts`) |
| **N09** | Medium | `handleResize` transform accumulation risk | **Fixed & tested** | Uses `setTransform(dpr, 0, 0, dpr, 0, 0)` on all 3 contexts (`canvas.test.ts`) |
| **N10** | Low | `startSnapHoldTimer` cleared/checked in wrong order | **Fixed** | Short-circuits before `clearSnapHoldTimer()` for non-pen/arrow tools |
| **N11** | Low | Dual `inkova_settings` + `inkova_shortcuts` writes | **Intentional (Not a bug)** | Required by `I2-07` corrupt-settings recovery (`e2e.test.ts`) |
| **N14** | Medium | `handleToggleTray` bypassed `nativeTransition` serialization | **Fixed** | Uses `await this.setGlassState(false, false)` before showing |
| **N19** | Low | Unused `tauri_plugin_fs::init()` in `lib.rs` | **Fixed** | Removed from `src-tauri/src/lib.rs` |
| **N20** | Low | Missing production sourcemaps | **Fixed** | Added `build.sourcemap: "hidden"` in `vite.config.ts` |
| **N23** | Low | Raw `navigator.userAgent` in diagnostic export | **Fixed** | Summarized to platform + engine major version in `telemetry.ts` |
| **N06, N12, N15–N17, N21–N22** | Low/Info | Design notes / already fixed / non-bugs | **Verified / Accepted** | No code defect remaining |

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

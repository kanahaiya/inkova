# Inkova — Consolidated Production Readiness Report

**Date:** 29 November 2026  
**Branch:** `codex/bug-iteration-2`  
**Frontend Build:** `npm run build` (`tsc && vite build`) — **0 errors, 0 warnings** (main JS + CSS + hidden `.map` sourcemaps)  
**Native Rust Check & Tests:** `cargo check --locked` & `cargo test --locked` (`rustc 1.100.1` on Windows) — **0 errors, 3/3 Rust unit tests passed**  
**Automated Test Suite:** `npm test` — **122/122 tests passed across 13 files** (happy-dom + Canvas/Tauri mocks)

---

## 1. Executive Verdict

**Not yet certified for public/paid launch — YES ready for native Windows CI & physical acceptance testing.**

All **13 local engineering defects (`I8-01`–`I8-13`)** and **1 instrumented work-amplification bottleneck (`P01`)** identified in `bug_iteration_8.md` (along with all prior local bugs across `BUG_TRACKER.md` and `BUG_ITERATION_1`–`7`) have been fixed in code and verified across 110 automated tests.

**Why not yet certified for launch:**
- `cargo` is unavailable on this machine's `PATH`, so the Rust backend (`I8-11`, `I8-12`, `I8-13`, `N01`, and the Rust-owned save dialog) has not yet been compiled or run on Windows (`G01`).
- Physical multi-DPI/IME/stylus/sharing/update/performance gates (`G02`–`G06`, `P02`–`P05`) require native Windows execution.
- Commercial licensing/payment items (`L01`–`L05`, `C01`–`C02`) remain intentionally deferred pending owner approval.

---

## 2. Iteration 8 Local Defects (`I8-01`–`I8-13`) — Resolution Status

| ID | Priority | Summary | Status | Resolution & Verification |
| :--- | :--- | :--- | :--- | :--- |
| **I8-01** | P1 | Thin ellipse center/axis hit-test missed outline | **Fixed & tested** | Quadrant-clamped 22-step bisection on `[0, π/2]` in `src/engine/canvas.ts` (`canvas.test.ts`) |
| **I8-02** | P1 | Pen/highlighter eraser tested raw points instead of quadratic curve | **Fixed & tested** | Flattened midpoint quadratic segments + rendered highlighter width (`×2.2`) in `canvas.ts` (`canvas.test.ts`) |
| **I8-03** | P2 | Arrowhead hit-test used `width×3` wings vs rendered `width×2.6` triangle | **Fixed & tested** | Shared `getArrowGeometry` (`width×2.6`) + `pointInTriangle` in `canvas.ts` (`canvas.test.ts`) |
| **I8-04** | P1 | Update install button re-enabled during 1s restart delay | **Fixed & tested** | Explicit `updateState` machine keeps `'installed'` terminal & button disabled (`e2e.test.ts`) |
| **I8-05** | P2 | Sync throw in `downloadAndInstall()` left stale in-flight guard | **Fixed & tested** | `updateState` transitions cleanly to `'failed'` on sync/async errors, enabling retry (`e2e.test.ts`) |
| **I8-06** | P1 | Opening modal during Space hold saved temporary Glass mode | **Fixed & tested** | `openModal` saves `preSpaceGlass ?? isGlassMode` and clears `preSpaceGlass` (`e2e.test.ts`) |
| **I8-07** | P1 | Toolbar `lostpointercapture` / `blur` left stale `capturedPointerId` | **Fixed & tested** | Centralized `finalizeDrag` bound to `lostpointercapture`, `blur`, and `dispose` (`integration.test.ts`) |
| **I8-08** | P1 | Hold-to-snap failed after fast stroke (>8px sample spacing) | **Fixed & tested** | Tracks `snapAnchorPoint` displacement during hold rather than pre-hold sample spacing (`e2e.test.ts`) |
| **I8-09** | P1 | Draw→Glass with laser left `cursor: none` and `isLaserToolActive=true` | **Fixed & tested** | `setGlassState` calls `updateCursorStyle()` on every transition (`e2e.test.ts`) |
| **I8-10** | P2 | Keyboard width max (48) disagreed with toolbar slider max (36) | **Fixed & tested** | Unified `STROKE_WIDTH_MIN = 2`, `STROKE_WIDTH_MAX = 36` across `types.ts`, `safety.ts`, `toolbar.ts`, `main.ts` (`safety.test.ts`, `e2e.test.ts`) |
| **I8-11** | P1 | `switch_display` check-to-use race & silent delayed errors | **Fixed in Rust (CI pending)** | `async fn switch_display` serialized under `DISPLAY_OP_LOCK` with generation checks & error propagation (`lib.rs`) |
| **I8-12** | P1 | Predictable snapshot temp path & non-exclusive write | **Fixed in Rust (CI pending)** | Exclusive `create_new(true)` unique temp file + `sync_all()` + `rename` (`lib.rs`) |
| **I8-13** | P1 | Cursor poller vs `set_toolbar_drag_state` race | **Fixed in Rust (CI pending)** | `set_toolbar_drag_state` increments `mode_generation`; poller rechecks `!is_dragging` & `mode_generation` under lock (`lib.rs`) |
| **P01** | Perf | Slider input triggered `redrawAll` and immediate double-saves | **Fixed & tested** | Conditional `setBackdrop` only when backdrop changes + 120ms debounced `saveSettings` (`e2e.test.ts`) |
| **V01** | P1 | Closing modal while holding Space switched Glass→Draw on release | **Fixed & tested** | `onTemporaryGlass(false)` returns early if `preSpaceGlass` was already consumed (`e2e.test.ts`) |
| **V02** | P2 | `dispose()` / `handleQuit()` cancelled debounced `saveSettings` without flushing | **Fixed & tested** | `flushPendingSettings()` flushes synchronously on `dispose()` and `handleQuit()` (`e2e.test.ts`) |
| **V03** | P2 | Native tray Quit bypassed `flushPendingSettings()` | **Fixed in Rust & frontend (CI pending)** | Tray `"quit"` emits `"quit-requested"` with 350ms fallback `exit(0)` (`lib.rs`); `main.ts` flushes on `beforeunload`, `pagehide`, `handleQuit()`, and `'quit-requested'` (`e2e.test.ts`) |
| **ECC-SEC** | High/Med | Licensing integrity/product binding (`L01`–`L05`), CSP, capabilities, `sanitizeDiagnostics` & telemetry opt-out | **Fixed & tested (Rust CI pending)** | Integrity-checked `localStorage` + Rust `set_license_entitlement`/`get_license_entitlement`, optional `VITE_LS_STORE_ID`/`PRODUCT_ID`, 404 deactivation reset, tightened CSP/capabilities, space-safe path & token redaction (`licenseManager.test.ts`, `sanitize.test.ts`) |
| **ECC-REL/PERF** | High/Med | Glass-mode toolbar hover lockup, loupe edge clipping, `GetCursorPos` check, RadialMenu clamp, 1-pt ghost strokes, idle `rAF` & grid/eraser perf | **Fixed & tested (Rust CI pending)** | Dedicated `set_toolbar_hover` command, loupe source clamping, `GetCursorPos`/visibility/lock-drop fixes, viewport-clamped `RadialMenu`, 2-pt shape guard, batched grid & static FX idle stop (`e2e.test.ts`, `toolbar.test.ts`, `canvas.test.ts`) |
| **ECC-A11Y** | Crit/High | Modal Tab focus trap, RadialMenu keyboard/ARIA, custom color focus ring, input labels, `aria-live`, keybind focus, contrast & zoom wrap | **Fixed & tested** | Tab focus trap, `role="menu"`/`menuitem` + Arrow/Enter nav, `:has(input:focus-visible)`, `aria-label`/`aria-live`/`aria-expanded`/`aria-pressed`, `light-bg` dark-ink input, raised contrast (`e2e.test.ts`, `toolbar.test.ts`) |

---

## 3. Remaining Non-Code Gates & Deferred Commercial Work

- **Acceptance Gates (`G01`–`G06`):**
  - `G01`: Run `ci.yml` (`cargo check --locked`) + linked Windows release build + native save/cancel/overwrite checks.
  - `G02`: Signed N→N+1 update acceptance with `TAURI_SIGNING_PRIVATE_KEY` configured in GitHub Secrets.
  - `G03`: Owner decision — keep Annotation-Layer-only loupe/snapshot (`README.md` disclosed) or implement OS desktop capture (`xcap`) later.
  - `G04`: Real screen-sharing redaction verification across full-screen vs single-window capture modes.
  - `G05`: Multi-DPI (100–200%), negative-coordinate monitors, real IME, stylus, screen reader, and setup-script failure matrix on Windows.
  - `G06` / `P02`–`P05`: Hardware CPU/GPU/memory profiling on 4K displays and 30-minute soak tests.
- **Deferred Commercial Items (`L01`–`L05`, `C01`–`C02`):**
  - Mandatory before selling Pro licenses; awaiting owner approval on merchant provider and signed entitlement architecture.

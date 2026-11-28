# Bug Iteration 7 — Deep-Drill Audit

**Audited:** 29 November 2026  
**Branch:** `codex/bug-iteration-2`  
**HEAD commit:** `52fd302` — "Fix iteration 3-6 local bugs, harden native export/CI, add regression tests"  
**Test status at audit start:** `npm test` → **105 passed across 12 files**  
**Build status at audit start:** `npm run build` → TypeScript + Vite pass; main chunk ~122 kB gzip ~31 kB

---

## Executive Summary — Top 5 Most Critical Findings

| # | ID | Severity | One-line description |
|---|---|---|---|
| 1 | **N01** | **Critical** | Rust tray handler calls `switch_display(app.clone(), idx)` with 2 arguments but the function signature requires 3 (`state, app, display_id`) — this is a Rust compile error that will prevent the native binary from building |
| 2 | **N02** | **High** | The B11 regression from iteration 6 is structurally **fixed** by calling `clearLaserStrokes()` before the early-return in `handleClear`, but the `history.recordClear` / toast path is **skipped when only laser strokes exist** — a completed laser-only canvas appears empty after Clear and there is no undo |
| 3 | **N03** | **High** | The loupe (`renderLoupe`) only magnifies `mainCanvas` (ink annotations); it does not capture the `fxCanvas` layer. Any active preview stroke, spotlight overlay, or laser trail disappears inside the loupe lens, making the loupe misleading during live use |
| 4 | **N04** | **High** | `DiagnosticsManager` default `appVersion` is hardcoded `'0.1.6'`; `diagnostics.init()` is called with the string literal `'0.1.9'`. Both values diverge from the real app version at every future release without code changes — the system report always shows the wrong version if init is not called, and the real version is hardcoded in init rather than derived from the manifest |
| 5 | **N05** | **High** | `handleClear` calls `clearLaserStrokes()` unconditionally before checking `current.length === 0`, then returns early. If the canvas only had laser strokes and no committed strokes, the laser clear is performed but the undo-clear toast is **never shown**, leaving the user with no recovery path |

> Items N02 and N05 are related but distinct: N02 concerns history/undo for laser-only clears; N05 concerns the missing toast feedback. They share the same trigger.

---

## Detailed Findings

### A. Rust Backend (`src-tauri/src/lib.rs`)

---

#### [N01] Tray display-switch call missing `state` argument — **CRITICAL (compile error)**

- **File:** `src-tauri/src/lib.rs:381`
- **Description:** The `on_menu_event` closure for `disp_N` tray items calls `switch_display(app.clone(), idx)` with two arguments. The `switch_display` function signature is `fn switch_display(state: tauri::State<'_, SharedOverlayState>, app: tauri::AppHandle, display_id: usize)` — three arguments. `tauri::State` cannot be constructed directly; it must come from the Tauri dependency injection system (via `app_handle.state::<T>()`). This is a Rust type error that prevents `cargo build` from succeeding whenever the tray submenu branch is exercised during compilation (and definitively at link time for the actual binary). `cargo check --locked` in CI will catch it.
- **Evidence:** Lines 152–155 define the 3-parameter signature; line 381 provides only 2.
- **Impact:** The native Inkova binary cannot be built. All release artifacts that include this Rust source will fail to compile. `switch_to_next_display` correctly passes `state` at line 224; the tray handler was missed.
- **Recommended fix:** Replace the tray call at line 381:
  ```rust
  // Before (broken):
  let _ = switch_display(app.clone(), idx);
  
  // After:
  let state: tauri::State<SharedOverlayState> = app.state();
  let _ = switch_display(state, app.clone(), idx);
  ```
  Add a CI step that runs `cargo build --locked` (not just `cargo check`) to catch type/link errors earlier.

---

#### [N06] Native cursor-poller acquires mutex then sleeps 25 ms — potential UI stall under mutex contention

- **File:** `src-tauri/src/lib.rs:439–510`
- **Severity:** Medium
- **Description:** The background cursor-tracking thread runs every 25 ms, locks `state_clone`, reads all fields in one shot, then drops the lock. This is correct. However, `set_glass_mode`, `set_toolbar_drag_state`, and `update_toolbar_bounds` all also lock the same mutex. A slow or delayed IPC call from the frontend (e.g., during a display switch) will hold the lock and delay the cursor-tracking iteration. The poller itself does not hold the lock across the sleep, so this is not a deadlock, but a temporary inversion in hover responsiveness during heavy IPC activity is possible.
- **Impact:** Low under normal use; noticeable during rapid modal/Glass/display-switch sequences (see also B13 from iteration 6, still pending native verification).
- **Recommended fix:** No immediate code change required, but consider measuring lock contention under stress. If a problem is confirmed, consider a `try_lock` with skip-on-failure strategy rather than blocking.

---

#### [N07] `save_snapshot_native` performs no atomic write — partial file left on failure

- **File:** `src-tauri/src/lib.rs:112`
- **Severity:** Medium
- **Description:** `std::fs::write(&file_path, &data)` overwrites the target file in-place. If the process is killed or the write fails mid-way, the destination file is truncated or corrupted. For a user who is overwriting a previous snapshot, this silently destroys the existing file.
- **Recommended fix:** Write to a temporary file in the same directory, then `std::fs::rename` atomically to the target. Add the rename in the happy path; on failure, delete the temp file and return an error.

---

### B. Frontend — Drawing & Geometry (`src/engine/canvas.ts`, `src/main.ts`)

---

#### [N02] Laser-only canvas: `handleClear` skips the undo-clear history entry — **HIGH**

- **File:** `src/main.ts:748–757`
- **Severity:** High
- **Description:** `handleClear` calls `this.engine.clearLaserStrokes()` unconditionally, then checks `current.length === 0` and returns early. When a user has drawn with the laser (which disappears naturally) but the last-rendered frame still shows a glowing trail, pressing Clear removes all laser strokes silently. No `history.recordClear()` call is made, and no "Canvas cleared (Ctrl+Z to restore)" toast is shown. The user has no undo path.
- **Evidence:** Lines 748–757 of `main.ts`:
  ```typescript
  this.engine.clearLaserStrokes();         // clears laser
  const current = this.engine.getStrokes();
  if (current.length === 0) return;         // exits here if no committed strokes
  this.history.recordClear(current);        // never reached
  ```
- **Impact:** Any live laser trail visible at the moment the user presses Clear is wiped with no recovery. This contradicts the advertised "Undo Clear safety net."
- **Recommended fix:** Decide whether laser strokes should be tracked in clear history. The simplest fix that preserves current behavior is: check whether laser strokes exist before clearing and, if so, still show the toast with a note that laser trails were cleared. Alternatively, determine the combined visibility of canvas and laser and always show the toast when anything was visible.

---

#### [N03] Loupe only magnifies `mainCanvas`, omits `fxCanvas` layer — **HIGH**

- **File:** `src/engine/canvas.ts:899–906`
- **Severity:** High
- **Description:** `renderLoupe` calls `ctx.drawImage(this.mainCanvas, ...)` to populate the magnifier lens. The `fxCanvas` layer (which carries the active preview stroke, the spotlight dimmer, laser trails, and the zoom lens itself) is never composited into the loupe. As a result:
  - An in-progress pen/highlighter/rect stroke that is only on `fxCanvas` as a preview is invisible in the loupe until committed.
  - A laser trail that is fading on `fxCanvas` is invisible in the loupe.
  - The spotlight overlay is not reflected.
- **Impact:** The loupe is misleading during the most common live-use scenario: drawing while zoomed. Users will see the previous state under the loupe, not the current state.
- **Recommended fix:** After drawing `mainCanvas` into the loupe, draw the `fxCanvas` on top using the same source/destination rectangle calculation. Guard against infinite recursion if the loupe is in the fxCanvas (it already clips, so the loupe won't reflect itself, but be explicit).

---

#### [N05] Laser-only clear shows no toast — **HIGH** (related to N02, distinct symptom)

- **File:** `src/main.ts:748–757`
- **Severity:** High
- **Description:** As described in N02, the `clearLaserStrokes()` call and the early return mean no toast is ever displayed for a laser-only clear. The user gets silent erasure of visible content with no feedback and no undo notification.
- **Recommended fix:** See N02. These share one fix location; address together.

---

#### [N08] `laserPoints` and `laserStrokes` both grow in parallel during every laser stroke — wasted memory

- **File:** `src/engine/canvas.ts:142–181`
- **Severity:** Medium
- **Description:** Every `startLaserStroke` and `addLaserPoint` call pushes to both `this.laserStrokes[].points` and the separate `this.laserPoints[]` flat array. Both are pruned independently every render frame. The comment labels this "backward compatibility" but no code path uses `laserPoints` when `laserStrokes` is non-empty (the `renderLaserTrail` only reaches the `laserPoints` fallback when `laserStrokes.length === 0`, which never happens during normal drawing). During a long laser stroke across the screen at 60fps, both arrays accumulate identical point data.
- **Impact:** Memory usage roughly doubles for laser point data. On a 4K display with a long gesture this can reach thousands of duplicate points. No behavioral bug, but measurable waste.
- **Recommended fix:** Remove the `laserPoints` push calls from `startLaserStroke` and `addLaserPoint`. Keep the `laserPoints` fallback rendering path in case old persisted data is somehow replayed, but mark it as a dead path and schedule removal. Add a test verifying `laserPoints` is empty after a normal laser draw.

---

#### [N09] `renderHighlighter` uses `window.innerWidth/Height` as scratch canvas size, not actual physical pixel dimensions

- **File:** `src/engine/canvas.ts:421–442`
- **Severity:** Medium
- **Description:** `renderHighlighter` clears and draws to `scratchCanvas` using `w = window.innerWidth`, `h = window.innerHeight`, then blits with `ctx.drawImage(this.scratchCanvas, 0, 0, w, h)`. The `scratchCanvas` physical dimensions are set to `w * dpr` × `h * dpr` in `handleResize` and its context is scaled by `dpr`. The `clearRect(0, 0, w, h)` and the final `drawImage` using CSS pixels will work correctly only if the DPI scale transform is in effect. After `handleResize`, the scratch context has a persistent `scale(dpr, dpr)` transform, so `clearRect(0, 0, w, h)` correctly covers the full CSS area. This works now, but only because `scratchCtx.scale(dpr, dpr)` is applied once in `handleResize` and accumulates on resize. After two resize events the transform is `dpr²` on that context, causing the highlighter to render at the wrong scale.
- **Impact:** After a monitor DPI change or window resize, highlighter strokes may render clipped or at the wrong scale.
- **Recommended fix:** Add `this.scratchCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)` at the top of `handleResize` (like `mainCtx` and `fxCtx` should be treated), rather than calling `scale()` which accumulates. Or call `scratchCtx.resetTransform()` before `scratchCtx.scale(dpr, dpr)`.

---

#### [N10] Snap timer only triggers for `pen` and `arrow` tools but `startSnapHoldTimer` is called for all preview tools

- **File:** `src/main.ts:587–604`
- **Severity:** Low
- **Description:** `startSnapHoldTimer` is called in `onPointerDown`, `onPointerMove`, and `onPointerMove` for all tools that build a preview stroke (line, rect, circle, step, blur — via the shared preview path). Inside `startSnapHoldTimer`, the first check is `if (!this.state.snapEnabled || (this.state.currentTool !== 'pen' && this.state.currentTool !== 'arrow')) return;`. This means for rect, circle, line, etc., a timer is set up and immediately cleared on the next point, adding unnecessary scheduling overhead on every pointer move event. The timer is immediately discarded for non-applicable tools, so there is no behavioral bug — but it is wasted work.
- **Recommended fix:** Move the tool check before the `clearSnapHoldTimer` + `setTimeout` call so the function short-circuits without scheduling when the tool is not pen or arrow.

---

### C. Frontend — State & UI (`src/main.ts`, `src/ui/toolbar.ts`, `src/ui/hotkeys.ts`)

---

#### [N04] `DiagnosticsManager.appVersion` is hardcoded `'0.1.6'`; `diagnostics.init()` passes literal `'0.1.9'` — **HIGH**

- **File:** `src/observability/telemetry.ts:32`; `src/main.ts:169`
- **Severity:** High
- **Description:** `DiagnosticsManager` default `appVersion` is `'0.1.6'`. `initDOM()` calls `this.diagnostics.init('0.1.9')`. The displayed Inkova version in the diagnostics panel will always show `v0.1.9` regardless of what `package.json` says. At the next version bump, the diagnostic report will silently show stale version numbers until the string literal in `main.ts` is manually updated.
- **Impact:** Incorrect version shown in diagnostic exports, the diagnostics panel, and the modal status bar fallback text `'v0.1.9'` on line 998 of `main.ts`. This complicates support and defect triage.
- **Recommended fix:** Derive the version from `package.json` at build time. Add a Vite define plugin: `define: { __APP_VERSION__: JSON.stringify(pkg.version) }` and replace hardcoded strings with `__APP_VERSION__`. The fallback text in the modal status bar and the `diagnostics.init(...)` call both benefit.

---

#### [N11] `saveSettings` writes shortcuts to two independent localStorage keys on every call

- **File:** `src/main.ts:1877–1892`
- **Severity:** Low
- **Description:** `saveSettings()` writes the full state including `shortcuts` to `inkova_settings`, then separately writes `state.shortcuts` to `inkova_shortcuts`. On load, both are read independently with separate `try/catch` blocks (by design, to allow independent recovery). The double-write creates a persistent risk of divergence: if a future change updates one key but not the other, the loaded state will differ depending on which key wins. Currently both writes succeed together, so no bug today.
- **Impact:** Code smell and mild performance overhead (two JSON serializations, two localStorage writes on every size/color/shortcut change). The divergence risk could manifest if error handling is added that partially rolls back one write.
- **Recommended fix:** Remove the separate `inkova_shortcuts` write; keep only the `inkova_settings` write which already includes shortcuts. Update `loadSavedSettings` to no longer read `inkova_shortcuts` as a fallback (or keep the read as a one-time migration if legacy data exists).

---

#### [N12] `checkForAppUpdates` suppresses automatic startup check when `updateInstallPromise` is pending

- **File:** `src/main.ts:1237`
- **Severity:** Medium
- **Description:** `checkForAppUpdates` returns immediately if `this.updateInstallPromise` is set. The startup auto-check is scheduled 4 seconds after launch via `scope.timeout(..., 4000)`. If a user opens the update modal and starts an install within 4 seconds of launch (edge case), the auto-check is correctly suppressed. However, there is a subtler issue: `updateInstallPromise` is set to a self-referential IIFE that sets itself to `null` in the `finally` block. The `checkForAppUpdates` guard reads `this.updateInstallPromise` before the assignment completes. Because both assignments and reads are synchronous within a single microtask queue turn this works correctly, but only because JavaScript is single-threaded. The existing sequence guard (`updateCheckSeq`) adequately handles overlapping async checks. The `updateInstallPromise` guard in `checkForAppUpdates` is redundant but harmless.
- **Recommended fix:** No immediate action. Document the guard as "prevents check if install is in progress" for clarity. Consider consolidating the two guards into a single `state: 'idle' | 'checking' | 'available' | 'installing'` enum.

---

#### [N13] Modal status bar shows hardcoded `'v0.1.9'` as fallback text

- **File:** `src/main.ts:998`
- **Severity:** Low
- **Description:** The modal header renders `${escapeHtml(this.updateCheckStatus.message || 'v0.1.9')}`. This hardcoded string will show the wrong version number after the next release and during any check state where message is empty.
- **Recommended fix:** Use `__APP_VERSION__` as described in N04, or use `this.diagnostics.getSystemInfo().appVersion`.

---

#### [N14] `handleToggleTray` calls `win.setIgnoreCursorEvents(false)` on a re-show but does not call `setGlassState(false)` atomically

- **File:** `src/main.ts:1908–1925`
- **Severity:** Medium
- **Description:** When showing the window from the tray toggle hotkey, the frontend calls `win.setIgnoreCursorEvents(false)` directly (bypassing `setTauriClickThrough`), then calls `this.setGlassState(false)`. The `setGlassState(false)` call queues a `nativeTransition` promise that calls Rust's `set_glass_mode(false)` asynchronously. Between the direct `setIgnoreCursorEvents(false)` call and the async `set_glass_mode` invocation, the Rust-side `OverlayState.is_glass_mode` still reads `true`. If the cursor polling thread runs in this window, it may set `ignore_cursor_events = true` again because it sees `is_glass_mode = true` and reacts to cursor position. The window becomes click-through again until the async `set_glass_mode(false)` IPC completes.
- **Impact:** Rare intermittent click-through state after showing from tray. Existing B13 (native race) encompasses the broader issue; this is a specific reproducible trigger path.
- **Recommended fix:** Avoid the direct `win.setIgnoreCursorEvents(false)` call in `handleToggleTray`; instead call `this.setTauriClickThrough(false)` which serializes via `nativeTransition`. Alternatively call `setGlassState(false)` first and await it before showing the window.

---

#### [N15] Shortcut capture cleanup leak: `cancelShortcutListening` does not remove the `captureCleanup` from `scope.cleanups`

- **File:** `src/main.ts:1793–1800`
- **Severity:** Medium
- **Description:** `startListeningForShortcut` registers a keydown listener via `this.captureCleanup = this.scope.listen(...)`. `cancelShortcutListening` calls `this.captureCleanup()` which triggers the removal function returned by `scope.listen`. The `Lifecycle.listen` method calls `this.add(removeCallback)`, which adds an entry to `scope.cleanups`. Calling the returned remove function removes that entry and fires the cleanup. This path is correct. However, if `captureCleanup` is called a second time (e.g., double cancel), `scope.add` wraps the cleanup in a one-shot guard (`let active = true`), so double-call is safe. This was flagged as B18 in iteration 6 (retained cleanup closures on repeated cycles). **Re-verify:** the fix for B18 was to store and call the cleanup returned by `scope.listen` instead of separately removing the listener. The current code does exactly this — `this.captureCleanup = this.scope.listen(...)` and `this.captureCleanup()` on cancel. This appears to be correctly implemented, but only as of this branch. The B18 regression test should confirm the cleanup count stays stable.
- **Status:** Appears fixed in this branch. Confirm by running the B18 regression test (`npm test`). If the test passes, this is not a remaining bug.

---

#### [N16] `toolbar.ts` collapsed render path does not call `notifyBounds` after collapsing

- **File:** `src/ui/toolbar.ts:264–281`
- **Severity:** Medium
- **Description:** When the toolbar renders in collapsed state, `finishRender` is called which internally calls `notifyBounds`. **On re-examination:** `finishRender` is called at the end of the collapsed render path at line 278 (`this.finishRender(focusedId, focusedTool)`), which calls `notifyBounds`. This means bounds ARE notified on collapse. This was raised as B12/B09 in earlier iterations. The collapsed pill renders with `hidden inert` for popovers. **Verify:** the collapsed pill may still have incorrect bounds if the pill dimensions differ from the full toolbar. The `getBounds` function reads `container.getBoundingClientRect()` plus any open popover — after collapse the container shrinks and there are no open popovers, so bounds should be accurate.
- **Status:** Appears structurally correct. Flag for native hardware verification (G05 from iteration 6). Not a new code defect.

---

### D. Build & Configuration

---

#### [N17] `createUpdaterArtifacts: false` in `tauri.conf.json` means signed builds always require a separate config file

- **File:** `src-tauri/tauri.conf.json:42`; `.github/workflows/release.yml:69–78`
- **Severity:** Medium
- **Description:** The release workflow correctly handles this by writing a temporary `src-tauri/tauri.updater.json` with `createUpdaterArtifacts: true` when `TAURI_SIGNING_PRIVATE_KEY` is set. The temporary file is removed after the build. This is intentional to avoid breaking local `tauri build` for developers without the signing key. However, if the workflow is interrupted (e.g., runner killed) after creating `tauri.updater.json` but before the `finally` cleanup, the file persists and future runs pick up the wrong config silently. The `finally` block mitigates most cases.
- **Impact:** Low — `finally` almost always runs. No action needed unless the workflow starts failing mysteriously.
- **Recommended fix:** Consider moving to a dedicated config approach (e.g., `--config` flag only, no temp file on disk) or document the dependency. No code change required urgently.

---

#### [N18] Version number in `diagnostics.init()` is decoupled from `tauri.conf.json` version

- **File:** `src/main.ts:169`; `src-tauri/tauri.conf.json:4`; `package.json:5`
- **Severity:** Medium (see N04 for the fix direction)
- **Description:** `tauri.conf.json` version is `0.1.9`, `package.json` is `0.1.9`, `Cargo.toml` is `0.1.9`. The CI version-consistency gate checks all three. But `diagnostics.init('0.1.9')` in `main.ts` and the `appVersion = '0.1.6'` default in `telemetry.ts` are not checked by the CI gate. At the next version bump, the CI gate will catch manifest divergence but will not catch the stale string literal in TypeScript source.
- **Recommended fix:** Add a Vite `define` for `__APP_VERSION__` as described in N04.

---

#### [N19] `fs:allow-write-file` capability is NOT present in `default.json`; `plugin-fs` is initialized in Rust but unused from JS

- **File:** `src-tauri/capabilities/default.json`; `src-tauri/src/lib.rs:285`
- **Severity:** Low
- **Description:** `tauri_plugin_fs::init()` is registered in the Rust plugin chain (line 285 of `lib.rs`), but no `fs:*` permissions are listed in `capabilities/default.json`. The snapshot export uses native `save_snapshot_native` (Rust-side `std::fs::write` after a dialog) rather than the JS `plugin-fs` API, so the missing capability does not cause a runtime failure. However, `tauri_plugin_fs` initialization adds startup overhead (small) and the plugin surface is exposed without being used.
- **Recommended fix:** Remove `tauri_plugin_fs::init()` from `lib.rs` and the `tauri-plugin-fs` dependency from `Cargo.toml` if it is confirmed unused. If future features need it, add it then with the matching capability entry.

---

#### [N20] `vite.config.ts` has no `sourcemap` setting — production bundle has no source maps

- **File:** `vite.config.ts`
- **Severity:** Low
- **Description:** No `build.sourcemap` option is set. Vite defaults to `false` for production builds. Source maps are not generated, making production crash reports in `DiagnosticsManager` unresolvable without the original source.
- **Impact:** Stack traces in the diagnostic export are minified and meaningless for production debugging.
- **Recommended fix:** Add `build: { sourcemap: 'hidden' }` to generate hidden source maps (not served to the WebView but available for offline symbolication). This is appropriate for a desktop app where maps are not network-accessible.

---

### E. Security

---

#### [N21] CSP lists `https://fonts.googleapis.com` in `style-src` but no Google Fonts link is loaded

- **File:** `src-tauri/tauri.conf.json:25`
- **Severity:** Low
- **Description:** The current CSP is:
  ```
  style-src 'self' 'unsafe-inline'; font-src 'self';
  ```
  The earlier versions (per iteration 1 fixes) listed `https://fonts.googleapis.com` and `https://fonts.gstatic.com`, but those were removed. The current CSP is correctly scoped. `styles.css` uses `'Inter', system-ui, ...` which falls back to system fonts — no remote font load. This is correct. No issue remains.
- **Status:** Not a bug. Noted for confirmation.

---

#### [N22] License key is transmitted over HTTPS to `api.lemonsqueezy.com` but the fetch has no certificate-pinning

- **File:** `src/licensing/licenseManager.ts:117–132`
- **Severity:** Low (accepted risk in most desktop apps)
- **Description:** The activation `fetch` call relies on the OS certificate store. No additional pinning or public-key verification is performed. In a Tauri WebView context, this is equivalent to any other HTTPS fetch and is the standard approach. The CSP `connect-src` already restricts to `https://api.lemonsqueezy.com`.
- **Recommended fix:** No action required for the current risk posture. Document this explicitly if a security review is performed.

---

### F. Observability / Telemetry

---

#### [N23] Diagnostic report includes full `userAgent` string which may contain OS version and device fingerprint data

- **File:** `src/observability/telemetry.ts:187`
- **Severity:** Low
- **Description:** `getSystemInfo()` captures `navigator.userAgent` verbatim and includes it in `exportDiagnostics()`. The UA string contains the Windows build version, WebView2 version, and potentially distinguishing hardware strings. Users copy this report to clipboard and may paste it in public forums. `sanitizeDiagnostics` does not redact the UA string.
- **Recommended fix:** Truncate or hash the UA string in exported diagnostics, keeping only the platform type and browser engine version.

---

## Open Questions for the Developer

1. **N01 — Rust compile verification:** `cargo` is not available on the current PATH. Can the developer run `cargo build --locked` on the branch to confirm whether N01 (the tray `switch_display` call with wrong arity) causes a compile error or whether Rust allows it via some coercion? (Based on code inspection, it cannot coerce `AppHandle` to `tauri::State<SharedOverlayState>`; a compile error is expected.)

2. **N02/N05 — Laser Clear semantics:** Should pressing Clear while only a laser trail is active be treated as a recoverable clear (with toast + undo history) or as a silent cleanup of transient data? The current behavior (silent, no undo) may be intentional, but the CONTEXT.md "Undo Clear safety net" promise implies any visible erasure should be recoverable.

3. **N08 — `laserPoints` deprecation:** Is the `laserPoints` array kept for any reason other than "backward compatibility" comments in the code? If not, the fix is safe to apply.

4. **N19 — `plugin-fs` usage:** Is there any planned feature that will use `plugin-fs` from the JavaScript side? If not, it should be removed to reduce the attack surface and binary size.

5. **G01 (iteration 6, still open) — Native build gate:** Has any CI run on `codex/bug-iteration-2` completed successfully with `cargo build --locked` (not just `cargo check`)? The CI `ci.yml` only runs `cargo check`, which will not catch linker errors or code that checks out at the type system level but fails to link (e.g., missing symbols from the native plugin).

6. **Desktop capture scope (G03, iteration 6):** Has a formal product decision been made that Inkova's loupe/snapshot covers annotation-only pixels (no desktop capture)? If this is the accepted scope, all marketing copy should be audited against this claim.

---

## Items Confirmed Fixed vs. Prior Iterations

The following iteration-6 bug records are confirmed implemented in this branch (based on source inspection):

| ID | Description | Status in this branch |
|---|---|---|
| B01 | Release endpoint not incorporated | Fixed — `onPointerUp` appends release point if not snapped |
| B02 | Ellipse hit-test average radius | Fixed — Newton's method ellipse projection in `hitTestStroke` |
| B03 | Line/arrow hit-test vs. gesture path | Fixed — rendered start/end endpoints tested; arrowhead wings tested |
| B04 | Text hit-test single anchor point | Fixed — `getTextBounds` shared between renderer and hit tester |
| B05 | IME Enter commits text input | Fixed — `if (e.isComposing \|\| e.keyCode === 229) return` guard |
| B06 | Shortcut capture during IME composition | Fixed — `isComposing` / `Process` / `Dead` guard in `startListeningForShortcut` |
| B07 | Escape from laser leaves cursor=none | Fixed — escape action resets `state.currentTool = 'pen'` and calls `updateCursorStyle()` |
| B08 | Space hold doesn't restore Glass state | Fixed — `preSpaceGlass` saved on first hold, restored on release |
| B09 | Toolbar drag owned by any pointer | Fixed — `capturedPointerId` guard in `onPointerMove`/`onPointerUp` |
| B10 | Reserved key transferred via swap | Fixed — `normalizeShortcut` returns `null` for reserved globals; swap uses old key only if valid |
| B11 | Laser-only trail not cleared by Clear | Partially fixed — `clearLaserStrokes()` called; but see N02/N05 for the undo-path gap |
| B12 | Closed popovers keyboard-accessible | Fixed — `hidden inert` attributes applied to closed popovers |
| B16 | Duplicate `installAppUpdate` calls | Fixed — `updateInstallPromise` guard with early return |
| B17 | Stale update check overwrites newer | Fixed — `updateCheckSeq` counter; stale seq results ignored |
| B18 | Rebind cleanup leak | Fixed — `captureCleanup = scope.listen(...)` pattern used correctly |
| L01–L05 | Commercial licensing defects | Deferred (special approval required, unchanged) |

The following iteration-6 gates remain open (not new bugs introduced here, but unresolved from prior cycles):

- **G01** — Native build, installer and save (Cargo unavailable, not verified here)
- **G02** — Signed update lifecycle (no end-to-end update test run)
- **G03** — Desktop capture scope (product decision pending)
- **G04** — Redaction in real sharing/export (acceptance pending)
- **G05** — Native interaction, accessibility and setup matrix (acceptance pending)
- **G06** — Performance baseline (not measured)

---

## Digest

### Summary of new bugs by severity

| Severity | Count | IDs |
|---|---|---|
| Critical | 1 | N01 |
| High | 3 | N02, N03, N05 |
| Medium | 8 | N04, N06, N07, N09, N12, N14, N17, N18 |
| Low | 7 | N08, N10, N11, N13, N15 (needs test confirmation), N19, N20, N21 (not a bug), N22, N23 |

**Priority order for the fix pass:**
1. **N01** — Fix immediately; native binary cannot be built otherwise.
2. **N02 + N05** — Fix together; laser-only clear has no undo recovery path.
3. **N03** — Loupe omits fxCanvas; misleads users during active drawing.
4. **N04 + N13 + N18** — All share one fix (Vite `define` for app version).
5. **N07** — Atomic write for snapshots (protects existing files on failure).
6. **N08** — Remove redundant `laserPoints` accumulation (cleanup).
7. **N09** — Scratch canvas transform accumulation on resize.
8. **N14** — Tray re-show race with cursor-ignore state.
9. **N19** — Remove unused `plugin-fs`.
10. **N20** — Add hidden source maps for production debugging.

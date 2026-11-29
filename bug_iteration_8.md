# Bug iteration 8 — current project audit and consolidated remaining work

**Review date:** 29 November 2026  
**Reviewed branch:** `codex/bug-iteration-2`  
**Reviewed HEAD:** `708ccdf` (includes `4226553`, iteration 7 fixes, and `52fd302`, iteration 3–6 fixes).  
**Working tree at audit start:** clean.  
**Scope:** audit/documentation only. No product-code fixes, commercial changes, commit, push or deployment in this pass.

## Verdict

**The project is improved, but it is not fully fixed or ready for an unconditional launch claim.** The current audit records **13 local engineering defects: 10 reproduced with focused checks and 3 established from source-level race/file-operation analysis**. Five previously identified licensing defects remain deferred. That is **18 identified bug records including deferred licensing**, not a claim that exactly 18 bugs exist in the entire product.

Performance risks and unexecuted native/visual acceptance are listed separately. They are not counted as proven defects or added again to the bug count.

| Inventory | Count | IDs / evidence |
| --- | ---: | --- |
| Reproduced local defects / inconsistent state | 10 | I8-01 through I8-10 |
| Source-confirmed native implementation gaps | 3 | I8-11 through I8-13; not reproduced on the native app |
| **Local engineering defect records** | **13** | **10 reproduced + 3 source-confirmed** |
| Deferred licensing defects | 5 | L01–L05; mandatory before paid launch, special approval required |
| **Bug records including deferred licensing** | **18** | Do not add overlapping historical IDs again |
| Performance/smoothness workstreams | 5 | P01–P05; one instrumented work-amplification probe, otherwise source-supported risks |
| Acceptance / product-scope gates | 6 | G01–G06; missing evidence/decisions, not additional proven bugs |
| Commercial policy/integration tasks | 2 | C01–C02; special approval required |
| Documentation/evidence reconciliation | 1 | D01 |

The owner explicitly deferred payment/licensing work. L01–L05 and C01–C02 remain **mandatory before paid launch — require special approval**. This report does not request commercial credentials, IDs, policy decisions or implementation now.

## What was verified

- Fresh permanent suite: **106 tests passed across 12 files** (`npm test`).
- Fresh TypeScript/Vite production build: **passed** (`npm run build`). Main JS: **126.07 kB / 31.81 kB gzip**, main source map **307.26 kB**. These are artifact sizes, not runtime speed measurements. Vite's bundling time is not total TypeScript/build duration.
- Focused probes used the actual app/engine methods with the repository's existing happy-dom, Canvas and Tauri mocks. **Ten distinct defects/state inconsistencies were reproduced**, plus one separate performance-operation-count check.
- One preliminary slider probe assumed happy-dom would clamp `input.value` to `max`; it does not. The corrected check establishes the real inconsistency—application width 38 versus declared slider maximum 36—without claiming a real-browser clamping observation.
- Temporary `src/iteration8-audit.test.ts` files were removed. They deliberately asserted defect presence; they are not permanent regression tests and are not included in the 106 passing feature tests.
- Reviewed the latest implementation and prior reports across drawing/shape geometry, erasing/history, text/IME, shortcuts, toolbar/modal/radial interaction, Glass/tray transitions, lifecycle, diagnostics, export, updater, Rust display/cursor/file handling, CI/release/configuration, licensing and readiness copy.
- Cargo remains unavailable on PATH. No native compilation/linking or runtime, installer, real signing/update, multi-monitor/DPI/stylus, screen-share privacy, screen-reader/browser visual acceptance or hardware performance benchmark was executed here.
- No remote security/dependency scan, external merchant verification or legal review was performed. Provider shutdown dates and integration recommendations in historical reports are not treated as verified current facts.

## Genuine progress — do not re-open obsolete findings

The following changes are present in the current source and/or permanent regression coverage:

- Release coordinates are incorporated for unsnapped preview strokes; text uses measured bounds for erasing; ordinary line erasing uses rendered endpoints.
- Text and shortcut-capture composition guards exist; Escape synchronizes the tool cursor; the simple Space-hold restoration path is tested.
- Toolbar move/up handlers check pointer ID and reject secondary pointer-down; closed popovers have hidden/inert/ARIA state; reserved shortcut swaps are validated.
- Clear removes completed laser trails and reports laser-only clearing. Laser clear undo remains a product-semantics question, not two separately counted high-severity bugs.
- Shortcut capture cleanup uses the Lifecycle cleanup handle; diagnostics reinitialization and modal tab-focus restoration have regression tests.
- Concurrent in-flight updater installs and stale checks are guarded. The success/retry edge cases below are separate gaps.
- The tray display-switch call now passes its state argument. Native build verification is still required; the old missing-argument finding is not current.
- Native save uses a Rust-owned destination dialog and a temporary file/rename sequence. Destination authorization is improved; temporary-file ownership below still needs correction.
- Release signatures are paired with the exact selected installer filename, not independently selected from two lists. Actual signature verification/update acceptance is still pending.
- Loupe composites preview/laser content; version information is injected from the package manifest; hidden source maps are generated; tray re-show awaits logical Glass mode changes.
- Laser point creation no longer appends every point to both legacy and current arrays. Do not keep claiming the earlier duplicate-array growth bug merely because an unused compatibility array remains declared.

## Current local issues — detailed register

Priority: **P1** affects core behavior, file safety or release reliability; **P2** affects consistency, edge cases or usability. “Source-confirmed” describes a demonstrable code path, not an observed native failure.

| ID | Priority / status | Trigger and remaining issue | Evidence / source | Fix direction and closure test |
| --- | --- | --- | --- | --- |
| I8-01 | P1 — reproduced | Thin ellipse hit test can miss ink within eraser reach. For an ellipse bounding box (0,0)–(400,40), width 2, an eraser centered at (200,20) with radius 24 must reach the outline only 20 px away, but returns false | `src/engine/canvas.ts:695`, three-iteration Newton projection. At the center, initial t=0 stays at the distant major-axis endpoint rather than the closest top/bottom point | Use a robust closest-point/distance method with interior/axis/degenerate cases; test center, near-axis, high aspect ratios and inside/outside tolerance against an independent geometry oracle. This is remaining B02 scope, not the obsolete average-radius bug |
| I8-02 | P1 — reproduced hit-test mismatch | Pen/highlighter erasing follows raw sample segments while rendering uses quadratic smoothing. A stroke through (0,0),(1000,1000),(2000,0) is erased at the unpainted control point (1000,1000) | `renderPen` versus `hitTestStroke` fallback in `src/engine/canvas.ts`. Probe confirms a hit; rendered quadratic geometry does not approach within radius 24 + half-width 1 | Share/flatten rendered curves for hit testing, including actual highlighter width; test hits on painted curve and misses near unpainted control points. Avoid checking only two-point straight strokes |
| I8-03 | P2 — reproduced / source-confirmed geometry mismatch | Arrow head eraser geometry is larger than the rendered head. Renderer uses width×2.6, hit tester width×3. Probe: arrow (-100,0)→(0,0), width 20, radius 0 hits (-59,34), outside the rendered triangle plus the implementation's half-width tolerance | `src/engine/canvas.ts:471` and `:717`. Rendering fills the head triangle, while hit-testing models two wings with a different length | Define arrow geometry once and use it for render/export/hit testing; include filled triangle interior, boundaries and outside points at several widths |
| I8-04 | P1 — reproduced | Successful installation is repeatable during the one-second restart delay. `finally` clears the install promise; `updateAvailable`/`updateObj` remain, checking becomes false, and the install button becomes enabled again | `src/main.ts:1291`, `installAppUpdate`; two sequential calls after resolved download invoke `downloadAndInstall` twice | Use an explicit installed/restarting terminal state; keep install disabled until restart or explicit recovery. Test successful resolution followed by another click/check/tray action before restart |
| I8-05 | P2 — reproduced conditional retry defect | A synchronous throw from `downloadAndInstall()` leaves a resolved promise stored as the in-flight guard. The inner finally assigns null before the outer assignment stores the IIFE promise; subsequent retry never invokes download again | Same method. Synthetic synchronously throwing adapter called twice is invoked once and leaves `updateInstallPromise` non-null. Normal asynchronous rejection is a different path | Assign operation ownership before running failure-prone code or clear ownership in an outer finally. Test sync throw, async reject, success and retry. This probe demonstrates a state-machine bug; it does not claim the current plugin normally throws synchronously |
| I8-06 | P1 — reproduced | A modal opened during a temporary Space hold remembers the temporary Glass state instead of the original Draw state. Start Draw → hold Space → open settings → release Space → close settings leaves Glass on | `preSpaceGlass`, `modalPreviousGlass`, `onTemporaryGlass`, `openModal`, `closeHelpModal` in `src/main.ts` | Model temporary override and modal override separately from the user's base mode. Test both starting modes, modal open/close before and after Space release, blur, Escape and tray show |
| I8-07 | P1 — reproduced | Toolbar lost pointer capture has no cleanup path. After down(pointer 1), lostpointercapture(1), a later down/move(pointer 2) cannot start dragging because capturedPointerId remains 1 | `src/ui/toolbar.ts:initDrag`; handlers exist for up/cancel, not lostpointercapture/blur | Centralize drag finalization, handle lost capture/blur/disposal, release native drag state and tolerate duplicate cancellation. Test capture stolen by another element/native dialog and a fresh subsequent drag |
| I8-08 | P1 — reproduced | Hold-to-snap fails after a normal fast stroke ends abruptly. It tests distances between the last four stored samples, not movement during the hold. Twelve horizontal samples spaced 20 px apart remain unsnapped after 600 ms with no new movement | `src/main.ts:590`, `startSnapHoldTimer`. The last four samples remain 60 px apart forever while stationary | Track elapsed time and cursor displacement since a stable hold anchor, not pre-hold spacing. Test fast stroke then stillness, slow stroke then stillness, actual jitter, deliberate movement and cancellation |
| I8-09 | P1 — reproduced | Changing Draw→Glass with laser selected leaves the invisible laser cursor and `engine.isLaserToolActive=true`. `setGlassState` updates state/banner but does not call `updateCursorStyle` | `src/main.ts:779`, `setGlassState`; probe asserts Glass=true while cursor='none' and laser flag=true. Escape's separate fix does not fix every mode transition | Centralize derived cursor/effect state for every mode/tool change. Test Glass toggles, Space, modal, tray and display recovery with laser selected; verify actual OS cursor too |
| I8-10 | P2 — reproduced state inconsistency | Keyboard width/settings accept up to 48 while toolbar range ends at 36. Starting at 36 and pressing `]` sets width 38, beyond the slider's declared max | `src/main.ts` width callback; `src/ui/safety.ts` setting clamp; `src/ui/toolbar.ts` max=36. No real-browser thumb clamping observation is claimed | Share width min/max/step across keyboard, state validation, slider and label. Test boundaries, persisted width 48 and switching between keyboard/slider input |
| I8-11 | P1 — source-confirmed display race / incomplete errors | Display-switch generation is checked then the lock is released before the delayed position/size/fullscreen calls. An older thread can pass its check, a new request can increment the generation, then the old thread still mutates the window. Delayed failures return silently although caller already received success | `src-tauri/src/lib.rs:switch_display`, `switch_gen` check followed by OS calls outside its guard | Order all display mutations through a single serialized owner and report completion/failure for the current operation. Test forced interleaving, rapid A/B/A, monitor removal and OS failures. An additional unchecked generation read alone is not sufficient |
| I8-12 | P1 — source-confirmed file-safety gap | Temporary export path is predictable (`.<filename>.tmp-<pid>`) and opened with `std::fs::write`, which overwrites an existing entry. It is not created exclusively. Existing temp files/links or simultaneous commands targeting the same filename can be overwritten or collide; cleanup removes the name without established ownership | `src-tauri/src/lib.rs:110–121`. No destructive filesystem probe or exploit was run | Create a unique temp file exclusively in the destination directory, write/sync through its owned handle, replace the approved destination with tested platform semantics, and remove only the temp owned by this operation. Test existing temp collision, concurrent exports, link handling, locked destination and disk-full preservation |
| I8-13 | P1 — source-confirmed native drag/cursor race | Glass generation protects mode changes, but `set_toolbar_drag_state(true)` does not change that generation. A poller that sampled dragging=false can apply a stale outside-toolbar result after drag start and re-enable click-through during the drag | Rust cursor poller final mode-generation check and `set_toolbar_drag_state`; generation/state check omits current dragging state | Revalidate/invalidate drag and relevant bounds state in the same ordered native cursor owner before applying OS changes. Test forced polling/drag-start interleavings, physical mouse-up outside window and stale bounds; do not rely only on frontend pointer capture |

### Targeted probe details

Temporary tests imported the existing e2e fixture/mocks and exercised the actual private methods at runtime. This is useful for state/geometry verification but does not simulate Windows behavior or pixel rendering.

- I8-01 checks a simple geometric invariant: eraser disk at a thin ellipse's center intersects its top/bottom outline.
- I8-02/I8-03 combine actual hit-test results with renderer geometry inspection; closure tests should also sample the rendered path independently, not copy the implementation formula.
- I8-04/I8-05 control update promise completion and count installer invocations; neither performed a real install.
- I8-06/I8-07 dispatch the relevant keyboard/pointer lifecycle and inspect subsequent state rather than only checking that a handler exists.
- I8-08 uses a fake clock with no motion after a fast straight stroke; actual recognition of that straight-line sample is not the blocker—the timer's stillness gate is.
- I8-09 checks state, CSS cursor and engine flag together.
- I8-10 verifies state exceeds the declared control range. Browser appearance still requires acceptance.

## Bottlenecks and smoothness concerns

These are not added to the defect count. Each requires a performance budget and measured before/after evidence before claiming a runtime regression or improvement.

| ID | Evidence / status | Cost or smoothness concern | Action and validation |
| --- | --- | --- | --- |
| P01 — Full document redraw on UI input | **Instrumented work amplification**: ten size-slider input events caused ten `redrawAll` calls, ten `saveSettings` calls and ten diagnostic events in the actual application callback | Unchanged backdrop is set on every toolbar state change. Slider/color manipulation can repaint every stroke, serialize settings twice and serialize/write the diagnostic ring synchronously | Separate state changes by effect; only redraw document for relevant changes; throttle transient preview and debounce persistence/logging. Compare slider interaction p95 latency on a large document before/after |
| P02 — Geometry growth and repeated scanning | Source-supported, unmeasured | Active pen/laser points have no memory/geometry budget. Eraser filters all strokes and scans geometry on every move; history limits snapshot count, not total retained document size. Long active laser renders its complete geometry repeatedly | Benchmark long strokes plus many-stroke documents; consider point coalescing/simplification, bounding boxes/spatial index and explicit memory budget. Preserve geometry and undo correctness |
| P03 — Full-resolution canvas/compositing/export | Source-supported, unmeasured | Main/FX/scratch RGBA buffers alone are ~95 MiB at physical 3840×2160; export adds ~32 MiB before Blob/PNG/GPU/IPC overhead. Highlighter scratch clear/composite is full-frame; export expands bytes to a JS number array for IPC | Measure peak and retained memory on 4K/DPI; use dirty bounds/caching if worthwhile, reduce copies where supported, test export failures. CSS dimensions plus DPR transforms are not automatically a bug |
| P04 — Continuous effect and polling work | Source-supported, unmeasured | Spotlight/zoom/preview keeps RAF active while stationary; native polling wakes every 25 ms, including hidden periods. Loupe now redraws preview/laser again at magnified scale, increasing work | Measure CPU/GPU with each effect, stationary/moving cursor, hidden/tray state and long laser stroke. Use demand-driven frames and visibility throttling only where correct; keep recovery responsive |
| P05 — Whole-DOM replacement and layout/focus work | Source-supported, unmeasured | Toolbar/modal render replaces HTML and rebinds controls; bounds measurement and focus restoration run repeatedly. This can disturb live inputs, popover interactions or accessibility at larger zoom levels | Profile repeated tool/style/modal updates; update only changed controls where justified. Verify focus, color picker, slider, keyboard, 200% zoom and narrow viewport behavior before optimization |

Measurements to record: machine/OS/WebView2 version, physical resolution/DPR, workload, median/p95 input-to-frame latency, long tasks, idle/active/hidden CPU, GPU usage if available, peak/retained memory and export duration. Agree target thresholds before deciding pass/fail. No arbitrary “zero latency” or “no degradation” claim is supported by build speed.

## Remaining launch gates

| ID | Status | Exit criteria / evidence needed |
| --- | --- | --- |
| G01 — Native build/install/file handling | Pending | Locked Rust check **and linked release build**; installer launch/update/uninstall on supported Windows; native save/cancel/overwrite/extension/invalid payload/locked-file/disk-full scenarios. I8-12 must close. Prior tray arity fix is present but compilation has not been verified here |
| G02 — Signed update/release | Pending | Exact artifact/signature/public-key verification, real N→N+1 install/restart, missing asset/offline/bad signature and retry tests. Close I8-04/I8-05; exercise staging/version/tag/missing-file gates with fixtures. Keep releases drafts until verified |
| G03 — Capture/loupe product scope | Owner scope decision or implementation pending | Explicitly approve annotation-only snapshot/loupe for launch with consistent demos/copy, or implement desktop capture with overlay exclusion/DPI mapping. Current preview/laser compositing does not capture underlying OS pixels |
| G04 — Privacy/redaction output | Pending real acceptance | Record supported whole-screen/window-sharing/export modes and verify mask inclusion/opacity. Document unsupported modes. A black rectangle in Canvas is not a guarantee for an underlying-window share |
| G05 — UI/UX/device/native acceptance | Pending | Multi-monitor including negative coordinates and hot-plug; 100/125/150/200% DPI; stylus+touch; actual IME; keyboard/popover/modal focus; screen reader/high contrast/zoom; tray/Glass recovery; GPU context restore; setup failure/reboot paths. Close I8-01–03/I8-06–11/I8-13 as applicable |
| G06 — Performance/soak | Pending | Same-machine baseline comparison for P01–P05; sustained drawing/erasing/undo/export and long effect sessions; 30-minute retained-memory check. A short smoke test does not establish performance stability |

CI currently runs main/master pushes and PRs targeting those branches; pushing this feature branch alone is not native verification. This audit did not open a PR, trigger CI, install a toolchain, publish or deploy.

## Deferred licensing and commercial work

These remain open by explicit owner direction. They must not block authorized local bug fixes, and they must not be silently marked resolved for a paid release.

| ID / earlier reference | Status | Remaining work |
| --- | --- | --- |
| L01 / I2-05 | Mandatory before paid launch — special approval | Editable cached Pro state/key/instance still establishes entitlement without authenticity verification. Approve a signed/verified entitlement design and test tampering/replay; encryption or moving a flag alone is not authenticity |
| L02 / I2-06 | Mandatory before paid launch — special approval | Non-string expiry becomes null and can be treated as unlimited validity. Define and enforce approved lifetime versus malformed expiry schema and migration |
| L03 / I2-14 | Mandatory before paid launch — special approval | Expected store/product/variant identity and revocation refresh lifecycle need approved provider integration |
| L04 / I2-15 | Mandatory before paid launch — special approval | Entitlement checks on access do not automatically disable already-active paid effects when expiry occurs. Define offline/expiry/suspend policy and transitions |
| L05 / I2-17 | Mandatory before paid launch — special approval | Activation/deactivation concurrency and stale-response state changes need serialization/versioning and failure/retry coverage |
| C01 / I2-27, I2-28 commercial scope | Special approval required | Approve canonical feature/usage-rights matrix and reconcile MIT/source versus restrictive binary EULA scope. Existing edits are not evidence of owner/legal signoff |
| C02 / I2-29 | Special approval required | Approve provider/checkout/migration policy and then verify actual integration/refund lifecycle. No unverified external provider sunset date is used as a blocker here |

## Reconciliation with earlier audits

### Iteration 6 local B records

| Earlier item | Current disposition |
| --- | --- |
| B01 | Release endpoint fix remains present; existing regression passes |
| B02 | Partial: average-radius bug replaced by projection, but interior/axis case remains I8-01 |
| B03 | Straight-line raw-path bug fixed; arrow geometry remains inconsistent (I8-03). Smoothed pen geometry is a separate I8-02 finding |
| B04–B07 | Measured text bounds, IME guards and Escape cursor synchronization remain in tested scope |
| B08 | Simple hold restoration fixed; modal overlap remains I8-06 |
| B09 | Secondary-pointer move/up and start filtering fixed; lost-capture recovery remains I8-07 |
| B10–B12 | Reserved swap, completed laser clear, hidden/inert closed popovers fixed in existing tested scope |
| B13 | Mode-generation check now protects Draw/Glass stale poller path; drag transition remains I8-13. Native acceptance pending |
| B14 | Partial: generation check exists but check-to-use race/error reporting remains I8-11 |
| B15 | Exact signature filename pairing fixed in code; live signed update verification remains G02 |
| B16 | In-flight duplicate installs blocked; post-success and synchronous-failure edges remain I8-04/I8-05 |
| B17–B18 | Check sequencing and capture-cleanup handle fixes remain in tested scope |

### Iteration 7 findings: corrected scope and false-positive avoidance

- **N01:** tray argument mismatch corrected; do not repeat it as a current compile defect. Compilation checks argument types before linking; linking is still a separate required check.
- **N02/N05:** laser-only clearing now reports feedback. Transient-laser undo is a product semantics choice; do not count the same clear path twice or assert high severity without an approved recovery promise. Ensure documentation says whether only committed ink is recoverable.
- **N03:** preview/laser loupe composition added. Spotlight treatment inside the lens needs visual/product acceptance, not a blanket claim that all FX remain omitted.
- **N04/N13/N18:** share one version-source concern, now addressed by manifest-driven version injection; do not count three bugs.
- **N06:** poller sleeps before locking; no “mutex held for 25 ms sleep” defect is established. Lock-contention/OS-call duration remains a measurement concern.
- **N07:** temporary-file/rename added; I8-12 describes the remaining ownership/collision issue rather than claiming direct writes still exist.
- **N08:** normal laser point creation no longer duplicates storage into legacy laserPoints; active geometry growth remains P02.
- **N09:** resetting canvas width/height resets drawing state; CSS-unit drawing with DPR transform is valid. Current code explicitly sets transforms. Do not infer resize-transform accumulation or under-clear solely from CSS dimensions.
- **N10/N12/N17:** unsupported-tool snap early return, skipping update checks during installation and a signed-build configuration override are design/control-flow choices, not defects by themselves. I8-08 is a separately demonstrated snap defect.
- **N14/N15/N16:** tray mode synchronization, stored cleanup callback and collapsed bounds notification improvements are present; validate native behavior rather than repeat stale claims.
- **N19–N22:** absence of unused filesystem write permission is not a bug; hidden source maps now exist; inspect actual CSP rather than claiming unused Google Fonts access; certificate pinning is not an automatically required fix for HTTPS licensing. No new access expansion is recommended by this audit.
- **N23:** user-agent details in a locally reviewable diagnostic report are a privacy/minimization decision, not automatically a data leak. Keep clear review/consent and best-effort wording.

### D01 — readiness documentation remains too broad

`PRODUCTION_READINESS_REPORT.md` acknowledges native/performance acceptance gaps, which is useful, but blanket statements that all B01–B18 are completely resolved are too broad given the remaining cases above. Code changes are not native regression tests; passing mocked tests is not complete UX/security proof. Update claims with exact tested scope, commit, artifacts and hardware evidence after fixes. Preserve historical audit evidence rather than overwriting earlier failures as if they never existed.

## Recommended repair order and completion checklist

1. **Geometry and input:** close I8-01–03 and I8-06–10. Share render/hit-test geometry, model base mode versus temporary/modal overrides, centralize cursor state, and define complete pointer-capture cancellation. Add tests for broad input families rather than one reported coordinate.
2. **Updater state machine:** close I8-04/I8-05 with idle/checking/available/installing/installed/restarting/failed states and explicit ownership. Test sync/async failure, retry, old checks, repeated clicks and disposal/restart timing.
3. **Native operations:** close I8-11–13 with serialized state/OS effects and owned unique temporary files. Run native build, failure-path tests and live device acceptance before declaring fixed.
4. **Smoothness:** profile P01–P05; implement the lowest-risk measured improvements first (conditional redraw and debounced persistence), then validate large documents and long sessions.
5. **Release proof:** finish G01–G06 and reconcile D01; decide annotation-only scope explicitly. Keep L01–L05/C01–C02 open pending special approval.

For each defect record, capture: code change, regression demonstrating desired behavior, full-suite result, relevant real integration result, and any remaining limitation. Avoid treating a test that merely mirrors the new formula as independent proof.

**Current conclusion:** 13 local defect records require attention, alongside native/visual/performance acceptance. Five commercial licensing defects are intentionally deferred. The latest 106-test/build pass is a useful baseline, not a guarantee of complete correctness, smoothness or launch readiness. This report changes documentation only.

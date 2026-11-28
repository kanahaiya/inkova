# Bug iteration 6 — deep audit, launch blockers and fix plan

**Audited:** 28 November 2026  
**Branch:** `codex/bug-iteration-2`; HEAD `cff5e5a` plus the existing uncommitted changes in this workspace.  
**Scope:** source review and targeted local probes, not implementation. Existing edits and reports were preserved. No commercial service was contacted, no license policy was changed, no branch/commit/push was performed.

## Decision and counts

**Do not treat the product as fully fixed or launch-ready yet. This audit identifies 23 bug records: 18 local engineering defects and 5 deferred licensing defects.**

| Inventory | Count | Evidence / meaning |
| --- | ---: | --- |
| Local defects reproduced with targeted tests | 15 | B01–B12, B16–B18; assertions deliberately verified broken behavior |
| Local defects established by source inspection | 3 | B13–B15; native race interleavings and manifest pairing defect; not reproduced on Windows/remote CI |
| Deferred licensing defects | 5 | L01–L05; source-confirmed, mandatory before paid launch, special approval required |
| **Identified bug records** | **23** | **18 local + 5 deferred commercial** |
| Acceptance / product-scope gates | 6 | G01–G06; these are missing evidence or decisions, not six more proven bugs |
| Performance bottlenecks needing measurement | 4 | P01–P04; source-supported cost risks, not measured regressions |
| Additional commercial policy/integration tasks | 2 | C01–C02; special approval required |
| Reporting/traceability task | 1 | D01; status claims exceed evidence |

These are findings from this audit, not a guarantee that the application has exactly 23 bugs in total. Gate and bottleneck rows reference related bug records; do not add every category together and call it a bug count. Previous reports used 32 broad work items, mixing defects, decisions and acceptance. This report uses separate, narrower bug IDs so that closure is testable.

**For the current owner-approved scope:** address the 18 local bug records and local launch gates. Licensing defects L01–L05 and tasks C01–C02 remain **mandatory before paid launch — require special approval**. No store IDs, product IDs, offline entitlement policy or payment implementation is requested now.

## Evidence collected

- Fresh permanent suite: `npm test` — **96 passed across 12 files**.
- Fresh `npm run build` — TypeScript and Vite passed. Main bundle: **122.67 kB, 30.88 kB gzip**. Vite reported 183 ms for bundling; this is not total build time or an app-performance benchmark.
- **15 distinct defect-presence probes succeeded** using the existing happy-dom/Canvas/native mocks and actual application/engine methods. The first text-IME probe hit a missing `ctx.rect` mock; after adding that mock, it reproduced the real composition bug. This harness failure is not counted as a product bug.
- Temporary `src/iteration6-audit.test.ts` files were removed after each probe run. The permanent suite was not modified by this audit. Passing defect-presence probes are evidence of remaining bugs, not additional passing feature tests.
- Reviewed drawing/recognition/rendering/history, text and modal state, keyboard/rebinding, toolbar/radial interaction, lifecycle and diagnostics, native dialog/display/cursor code, release/CI/configuration, licensing and readiness documentation.
- `git diff --check`: no whitespace errors; line-ending warnings only.
- Cargo is not available on PATH. Rust compilation/linking, native file dialogs, real Windows cursor behavior, installers, actual updates/signatures, multi-display/DPI, GPU, physical IME/stylus, screen sharing and runtime performance have **not** been certified.
- No remote dependency vulnerability scan, provider migration verification or legal review was performed. Do not carry forward external provider shutdown dates from earlier reports as verified facts.

Evidence labels below: **Reproduced** = deterministic local probe; **Code-confirmed** = demonstrable implementation gap/interleaving; **Acceptance pending** = implemented behavior needs real integration evidence. Priorities: **P1** core reliability/release correctness, **P2** usability/edge-case correctness/maintenance. Commercial licensing severity is scoped to paid launch.

## Local bug register — 18 records

| ID / priority | Status | Trigger and observed/derived failure | Source anchor | Fix and closure test |
| --- | --- | --- | --- | --- |
| B01 / P1 | Reproduced | Pointer-down at (10,10), last move at (30,30), pointer-up at (80,80): stored line ends at (30,30). Release coordinates are never incorporated. Fast release can shorten strokes/shapes or leave a one-point invisible shape | `src/main.ts:526`, `onPointerUp` | Incorporate the owned release endpoint for appropriate tools, preserving explicit snap/cancel semantics. Test release without a final move, taps, line/rect/ellipse/pen and snapped strokes |
| B02 / P1 | Reproduced | Ellipse from (0,0) to (400,40): eraser misses visible edge (400,20) and hits empty point (200,130). Hit test uses average radius, not ellipse geometry | `src/engine/canvas.ts:671`, `hitTestStroke` | Use distance to the actual ellipse outline with stroke-width tolerance and degenerate-axis handling. Test very wide/tall ellipses, near-edge hits and far empty points |
| B03 / P1 | Reproduced | Line gesture through (0,0), (200,200), (400,0) renders a straight segment at y=0, but eraser tests the captured V-shaped gesture. It misses the visible midpoint and erases in empty space. Arrow shaft shares this mismatch | `src/engine/canvas.ts:444`, `renderLine`; `hitTestStroke` segment loop | Hit-test rendered endpoints for line/arrow, including arrowhead geometry; compare geometry across rendering, export and erasing. Test curved drag paths producing straight shapes |
| B04 / P2 | Reproduced geometry defect | Text is represented by one anchor, so eraser uses a small circle around that anchor regardless of measured text length. The far end of a long visible note cannot be erased by touching it | `src/engine/canvas.ts:585`, `renderText`; `hitTestStroke` single-point branch | Share measured text bounds between renderer and hit testing, including padding/font. Test long notes at their far end and just outside their box; keep step/dot geometry separate |
| B05 / P1 | Reproduced | A composing Enter on the canvas text input immediately commits/removes it. Window hotkey guards cannot protect the input's own key handler | `src/main.ts:604`, `promptTextInput` | Ignore Enter/Escape while composing; handle composition completion correctly. Test synthetic `isComposing` and physical Windows IME candidate acceptance followed by a separate commit |
| B06 / P2 | Reproduced | During shortcut capture, a composing `j` is saved as Pen's shortcut and capture exits. The capture-phase handler bypasses the normal composition guard | `src/main.ts:1718`, `startListeningForShortcut` | Guard composing/dead/process keys before preventing propagation or saving. Test IME, modifiers, cancellation and ordinary rebinding |
| B07 / P1 | Reproduced | Escape from laser drawing mode sets current tool to Pen but leaves `body.style.cursor='none'` and `engine.isLaserToolActive=true`. Cursor/renderer state no longer matches the selected tool | `src/main.ts:282–305`, Escape action; `updateCursorStyle` | Route all tool transitions through one state/effect/cursor synchronizer. Test Escape from every tool and from active effects, both Glass and Draw |
| B08 / P2 | Reproduced | Starting in Glass mode, press/release Space: release forces Draw mode rather than restoring the pre-hold mode | `src/ui/hotkeys.ts`, Space keydown/keyup/blur; `src/main.ts:317` | Save previous Glass state for temporary hold; restore it on release/blur without stale restoration over modal actions. Test both initial modes, repeat keydown and focus loss |
| B09 / P1 | Reproduced | Toolbar pointer 1 starts a drag; movement from pointer 2 moves it, and pointer 2 release terminates it. Canvas ownership was fixed but toolbar ownership was not | `src/ui/toolbar.ts:633`, `onPointerMove`; `:662`, `onPointerUp` | Filter move/up/cancel by capturedPointerId, reject secondary starts and clean up lost capture. Test interleaved pen/touch/mouse events and cancellation |
| B10 / P1 | Reproduced | `validShortcuts({'switch-display':'p'})` gives Pen `ctrl+shift+d` through collision swapping even though `normalizeShortcut('ctrl+shift+d','pen')` rejects it. The UI can advertise Pen on a fixed display shortcut which dispatches display switching | `src/ui/safety.ts:36–38`; `src/main.ts`, `updateShortcut` | Validate both sides of swaps; never transfer a reserved key to a different action. Share one atomic rebinding algorithm between load and UI. Test all fixed global combinations and duplicate swaps |
| B11 / P2 | Reproduced | Draw/release a laser trail with no permanent strokes, then Clear: completed laser trail remains. `handleClear` returns early when committed strokes are empty and never clears transient trails | `src/main.ts:726`, `handleClear`; `src/engine/canvas.ts`, `clearLaserStrokes` | Clear visible transient drawing as well as committed strokes; define Undo Clear's scope explicitly. Test laser-only, mixed ink/laser and active laser cancellation |
| B12 / P1 | Reproduced DOM / code-confirmed visibility | Closed color/backdrop popovers use opacity 0 and pointer-events none but leave controls enabled/focusable. A closed color button retains tabIndex 0 and can receive focus, so keyboard navigation reaches invisible controls | `src/styles.css:330`; toolbar popover markup | Use hidden/inert or appropriate visibility/tab-order management when closed; restore trigger focus on close. Test keyboard traversal and screen-reader exposure for both popovers in both orientations |
| B13 / P1 | Code-confirmed race; native reproduction pending | Poller snapshots `is_glass=true`, releases mutex, then `set_glass_mode(false)` enables mouse input; stale poller later writes ignore-cursor=true without rechecking mode. It can leave Draw/modal UI click-through because later polls skip while Glass is false | `src-tauri/src/lib.rs:412`, state snapshot; `:459–467`, cursor write | Serialize mode/hit-test application under a single authority/version; reject stale computations and order OS side effects with state. Test forced interleaving, rapid modal/Glass/hover transitions and recovery |
| B14 / P1 | Code-confirmed race/error handling; native reproduction pending | Every display switch spawns an independent delayed thread. Older delayed operations can run after newer requests and move/focus the window back. OS move/size/fullscreen failures are discarded while success is returned | `src-tauri/src/lib.rs:148–175`, `switch_display` | Serialize switches or version requests; propagate failures and emit completion only for the current successful switch. Test rapid A→B→A, hot-plug and failed positioning |
| B15 / P1 | Code-confirmed release pairing gap | Manifest chooses first installer and first signature independently. Multiple/stale signatures can pair a valid signature for a different file with the chosen URL. Non-empty signature validation does not check the artifact relationship | `.github/workflows/release.yml:123–136` | Resolve the exact signature belonging to the selected installer, enforce one target/architecture and verify it against the configured public key. Fixture-test shuffled/extra signatures, mismatched files and missing pairs; then run real update acceptance |
| B16 / P1 | Reproduced | Two overlapping `installAppUpdate()` calls both invoke `downloadAndInstall()`. Method has no in-flight guard; install button is rendered without disabling during installation | `src/main.ts:1252`, `installAppUpdate`; updater button template | Track a single install promise/state; disable install actions and reject duplicate entry. Test double click, tray/modal rerender and retry after failure; preserve safe restart behavior |
| B17 / P1 | Reproduced | Start two update checks; newer response advertises v9, older response later returns null and overwrites it with up-to-date. Automatic and manual checks can overlap | `src/main.ts:1212`, `checkForAppUpdates` | Deduplicate or version requests; only latest valid request may update UI. Avoid checks overwriting installation state. Test delayed old success/error/null responses |
| B18 / P2 | Reproduced retention defect | Ten start/cancel shortcut captures add ten entries to Lifecycle.cleanups even though native DOM listeners are manually removed. Cleanup closures survive until app disposal | `src/main.ts:1745–1751`; `src/lifecycle.ts`, `listen/add` | Store and call the cleanup returned by `scope.listen` instead of separately removing the listener. Test hundreds of rebind/cancel cycles with stable listener/cleanup counts |

### Probe recipes for the fix pass

Convert these defect-presence probes into assertions of corrected behavior rather than preserving assertions of the bug:

- B01: owned down(10,10), move(30,30), up(80,80); require final endpoint (80,80).
- B02: ellipse bounding box (0,0)–(400,40), width 2, eraser radius 24; visible right edge must hit, (200,130) must miss.
- B03: straight-line tool gesture (0,0)→(200,200)→(400,0); midpoint (200,0) must hit; old gesture corner must miss.
- B04: use a deliberately long text string and actual/stable measured font metrics; hit inside the far end of its rendered pill. The audit called the real hit-test branch directly; pixel rendering remains an acceptance step.
- B05/B06: dispatch `KeyboardEvent('keydown', {key:'Enter' or 'j', isComposing:true, bubbles:true})`; input/capture must remain active without committing/rebinding.
- B07/B08: assert currentTool, cursor CSS, engine effect flag and Glass state together after Escape/temporary holds.
- B09: down pointer 1, move/up pointer 2; position and active drag must remain owned by pointer 1.
- B10: rebind switch-display to `p`; no other action may inherit `ctrl+shift+d`.
- B11/B12: Clear must remove a completed laser-only trail; a closed popover must not be in keyboard tab order/accessibility exposure.
- B16/B17: control promise resolution order and invocation counts; require one installation and prevent stale check overwrites.
- B18: loop start/cancel capture; require no growing cleanup registry.

## Deferred licensing defects — 5 records

These findings are source-confirmed, not a request to implement commercial behavior now. Do not count these again under the local bug table.

| ID / earlier ID | Status | Remaining defect | Required eventual fix / verification |
| --- | --- | --- | --- |
| L01 / I2-05 | Deferred — mandatory, special approval | `loadFromStorage` trusts an editable Pro flag plus arbitrary nonempty key/instance values. `isPro` accepts that forged cache | Approve authenticated entitlement trust design. Signing/verification is needed; merely encrypting or relocating an unauthenticated flag does not establish authenticity. Test tamper/replay/migration/offline cases |
| L02 / I2-06 | Deferred — mandatory, special approval | Non-string cached expiry normalizes to null; `isPro` treats null as no expiry. Malformed data can become unlimited validity | Approve schema that distinguishes approved lifetime entitlement from invalid/missing expiry; test malformed cached and provider responses |
| L03 / I2-14 | Deferred — mandatory, special approval | Activation accepts active provider response without matching expected product/store/variant; no implemented revocation refresh lifecycle | Approve provider identity/configuration and validation/revocation contract; test wrong product and revoked/refunded responses |
| L04 / I2-15 | Deferred — mandatory, special approval | `isPro` checks time when queried, but no expiry transition clears already-enabled spotlight/zoom and other paid state | Approve offline/expiry policy; implement and test expiry during an active session, including long suspend/resume |
| L05 / I2-17 | Deferred — mandatory, special approval | Activation/deactivation requests lack common serialization/versioning; stale responses can overwrite newer entitlement state | Approve integration then serialize operations/ignore stale results; test delayed activation versus deactivation, retries and disposal |

Source: `src/licensing/licenseManager.ts` (storage normalization, `isPro`, `activate`, `deactivate`) and paid-effect handling in `src/main.ts`. No real activation request or provider account test was performed.

## Release blockers / acceptance gates — 6 gates, not extra proven bugs

| Gate | Status | Blocking evidence gap or decision | Concrete exit criteria |
| --- | --- | --- | --- |
| G01 — Native build, installer and save | Blocked by missing local native toolchain/evidence | Cargo unavailable on PATH; new Rust-owned save dialog has not been compiled or exercised here. `cargo check` alone is not an installer/link/runtime check | Successful locked Windows native check, full release build, clean install/launch/uninstall and save/cancel/overwrite/invalid-data tests. Verify PNG extension behavior and failed writes; consider atomic replacement to avoid damaging an existing file on failed write |
| G02 — Actual signed update lifecycle | Acceptance pending; B15–B17 must close | Manifest generation and signing-state propagation now exist, but no signed end-to-end result establishes artifact/key/URL correctness | Version N→N+1 download/install/restart using matching configured public key, actual published asset URL, missing asset/offline and bad signature tests; duplicate install/check tests; keep release draft until evidence is reviewed |
| G03 — Desktop-capture scope | Product decision or missing feature | Current loupe/snapshot uses annotation pixels/backdrops; README now admits this. This is not a completed desktop-capture implementation | Owner explicitly accepts annotation-only scope and all launch copy/demo match, or implement native desktop capture with overlay exclusion, DPI mapping and source-pixel tests |
| G04 — Redaction in real sharing/export | Acceptance pending | Label/README limitations improved; unsupported window-share modes can omit overlay. Opaque fill alone does not prove sensitive content is concealed in a given output | Record supported full-screen/window-sharing and export scenarios, test opaque output, clearly document excluded paths; no blanket privacy certification |
| G05 — Native interaction, accessibility and setup matrix | Acceptance pending; B05–B14 relevant | No actual multi-monitor/DPI/stylus/IME/GPU/keyboard-accessibility/setup-failure execution here | Cover 100/125/150/200% DPI, negative-coordinate monitor, display removal, rapid switching, pen+touch, IME, tab/escape/popovers, zoom/high contrast, tray recovery and GPU restore; execute setup missing-command/install-failure/reboot cases |
| G06 — Performance baseline | Acceptance pending | Passing mocks and Vite build duration say nothing about frame latency, native CPU or memory stability | Same-machine before/after measurements for idle, effects, large documents, repeated erase/undo/export, long laser stroke and 30-minute session; record median/p95 input-frame latency, CPU and peak/retained memory; agree target thresholds before declaring no regression |

Do not assume that pushing this branch alone runs CI: `.github/workflows/ci.yml` currently triggers pushes only to main/master, or pull requests targeting them. Select an authorized PR/workflow route for native verification. This audit did not push, publish or trigger remote CI.

## Performance bottlenecks — investigate before promising no degradation

| ID | Status / source | Potential cost | Measurement and improvement direction |
| --- | --- | --- | --- |
| P01 — Full-resolution buffers and redraw | Source-supported risk; `CanvasEngine.handleResize`, `renderHighlighter`, `redrawAll`, `eraseAt`; app toolbar state callback | Three full-size RGBA canvases are about 95 MiB at physical 3840×2160 before GPU/encoding overhead. Export adds a fourth (~32 MiB), Blob, byte array and JSON number-array IPC copies. Each highlighter redraw clears/composites a whole scratch canvas; erase redraws all remaining strokes | Measure 4K and mixed DPI with many highlighters; use dirty bounds/tiles where warranted, avoid backdrop redraw when unchanged, avoid unnecessary full byte-array copies |
| P02 — Growing geometry/history and sustained effects | Source-supported risk; `activePoints`, `laserStrokes`, `renderLaserTrail`, `HistoryManager` | No point/stroke budget or simplification for long gestures/documents. Active laser retains all points until release and renders multipass geometry each frame; legacy laserPoints duplicates point storage. History limits arrays to 50 but not document byte size | Stress a long continuous laser/pen gesture and large canvas; measure growth; simplify/coalesce points and define memory budget without altering visible geometry/undo behavior |
| P03 — Synchronous settings/diagnostic work | Source-supported risk; toolbar input→onStateChange→setBackdrop/saveSettings/trackEvent; `persistLogs` | Slider/color input can redraw the document, write settings twice and serialize/write up to 60 log entries synchronously per input event. This can create latency on large canvases or slow storage | Profile slider/color interactions with large documents; separate transient preview from persistence, debounce saves, avoid unnecessary redraw/logging and bound serialization cost |
| P04 — Native polling and continuous FX frames | Source-supported risk; Rust 25 ms cursor loop; `renderFxFrame` | Native loop wakes about 40 times/sec, including while hidden; active spotlight/zoom/preview keeps full-frame work running even when stationary. Actual overhead has not been measured | Measure idle/hidden/effect CPU and frame costs; pause when hidden and use event-driven/demand rendering where possible while retaining cursor recovery correctness |

B18 is a measured cleanup-registry growth defect, not merely a suspected bottleneck. P01–P04 are not claims that performance has already degraded; benchmark them before choosing invasive optimization.

## Commercial/policy and reporting tasks

| ID | Status | Work remaining |
| --- | --- | --- |
| C01 / I2-27, I2-28 commercial portion | Mandatory before paid launch — special approval | Approve canonical Free/Pro rights/entitlements and reconcile MIT source license versus restrictive binary EULA scope. Recent EULA edits are present, but this audit does not treat them as owner approval. Align app, README, checkout and terms after approval |
| C02 / I2-29 | Mandatory before paid launch — special approval | Approve provider, checkout and licensing integration plan. Verify any external provider dates/capabilities at decision time; no merchant migration claims are relied on here |
| D01 — Status evidence | Pending | `BUG_ITERATION_5.md` and `PRODUCTION_READINESS_REPORT.md` overstate closure. A frontend build and 96 mocks do not verify all native/security/CI paths. Replace blanket claims with exact tests, artifact hashes, hardware evidence and remaining IDs after fixes; preserve audit history rather than rewriting previous evidence as if failures never existed |

## Reconciliation with earlier I2 IDs

This table avoids reopening fixes that the latest changes genuinely addressed. “Narrow fixed” does not certify whole-feature/native acceptance.

| Earlier ID(s) | Iteration 6 disposition |
| --- | --- |
| I2-01, 02, 03, 04, 07 | Narrow existing regression scope remains fixed; new text/input problems are separately listed |
| I2-08 | Partial: B10 shows indirect reserved-key collision bypass |
| I2-09 | Geometry implementation exists; G05 still required |
| I2-10 | Registration tracking, local fallback and warning UI now exist; prior missing-fallback finding is closed in tested scope; real global collision acceptance remains G05 |
| I2-11 | Partial: text-input and capture-phase composition bugs B05/B06 bypass normal hotkey guard |
| I2-12 | Canvas pointer ownership fix remains; separate toolbar drag ownership bug B09 |
| I2-13 | G03 capture-scope gate; README disclosure improved |
| I2-16 | Label fix present; real output/privacy acceptance G04 remains |
| I2-18 | B13 native race means frontend serialization did not close the entire issue |
| I2-19 | Undo Clear exists; B11 covers uncleared completed laser trails |
| I2-20 | Manifest generation exists now; B15–B17 and G02 remain |
| I2-21 | Native dialog now authorizes destination; old renderer-supplied arbitrary-path finding is no longer current. Native compile/save acceptance remains G01 |
| I2-22, 23 | Log validation/private-key minimization fixes remain in tested scope; best-effort limitations remain explicit |
| I2-24 | Prior diagnostics reinit and startup-listener cleanup fixed with regression; B18 reveals separate retained rebind cleanups |
| I2-25 | Separate installer gates, version checks and signing-step propagation now exist; exact installer/signature pairing B15 and signed acceptance G02 remain |
| I2-26 | Setup error checks implemented; actual failure/reboot paths in G05 |
| I2-28 factual portion | Privacy/capture wording improved; D01 readiness claims and C01 licensing scope still require work |
| I2-30 | Prior tab-focus rerender bug fixed with regression; invisible popover focus B12 and G05 still open |
| I2-31, 32 | G01/G05/G06 acceptance remains outstanding |
| I2-05, 06, 14, 15, 17 | L01–L05, deferred as requested |
| I2-27, 29 | C01/C02, deferred as requested |

## Coordinated fix plan for one final engineering pass

### 1. Freeze the reviewed baseline and add failing regressions

Capture the current source revision before implementation. Turn B01–B12 and B16–B18 recipes into permanent tests of desired behavior; add native race/transition tests and release-file fixtures for B13–B15. Keep native mocks clearly separated from real integration evidence. Do not count a test asserting current failure as a fixed feature.

### 2. Fix by shared subsystem, not one report row at a time

- **Drawing geometry:** B01–B04 and B11. Share geometry between renderer/hit tester; preserve snapped shapes and history. Test export appearance too.
- **Input/UI state:** B05–B10 and B12. Centralize tool/effect/cursor synchronization and rebinding validation; preserve composition, pointer ownership and focus.
- **Lifecycle/updater:** B16–B18. Use explicit in-flight ownership and cleanup handles; test delayed responses, retries, reinit and disposal.
- **Native/release:** B13–B15. Version/serialize native transitions, propagate OS errors, and bind manifest signatures to exact artifacts. Do not mark these done without native build and update evidence.

### 3. Run complete regression and acceptance gates

Run full frontend tests/build, native check/build, release staging fixture tests and G01–G06. Use the same machine/workloads for performance comparisons. A 15-minute smoke test is useful but does not replace update failure cases, multi-display stress or a long-session memory test. Record failures and fix/retest the affected subsystem before expanding claims.

### 4. Reconcile the evidence and release scope

Update each B/L/G/P/C/D status with exact evidence and remaining limitations. Confirm annotation-only versus desktop capture scope. Only then decide whether a local/free release is ready. Paid release additionally requires special approval and closure of L01–L05 and C01–C02.

**Completion standard:** all 18 local bug records corrected with relevant regression/native evidence; all applicable launch gates passed; performance risks measured and acceptable; documentation matches tested behavior. Deferred commercial work remains visibly open until approved. No finite audit can promise that one pass will discover every possible bug, but this register provides a concrete consolidated repair and verification plan.

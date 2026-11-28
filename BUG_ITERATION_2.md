# Bug iteration 2 — current fix status

**Updated:** 28 November 2026  
**Branch:** `codex/bug-iteration-2`  
**Base:** `87b8ca8` (`codex/bug-iteration-1`, `after all this`)

This current table supersedes the historical audit below. Fixed means fixed within the stated tested scope, not certification of the whole product. Local launch readiness is **not yet established**: native capture/export, installer/update behavior, security boundaries, display/DPI handling and performance acceptance remain open.

**Owner decision:** Payment and licensing integration are deferred. They are **mandatory before paid launch — require special approval**. Do not request provider IDs, implement payment policy, change entitlement rules, or choose an offline grace period until that approval. Local reliability work can proceed independently.

## Current status table

| ID | Issue | Current status | Changes / evidence | Next action |
| --- | --- | --- | --- | --- |
| I2-01 | Drawing continues behind modal | Fixed — regression tested | Opening settings cancels the owned gesture; move/up cannot continue behind it | Native pen acceptance with modal interruption |
| I2-02 | Escape commits preview | Fixed — regression tested | Escape cancels previews and rolls back unfinished erasing | Include stylus cancellation in device pass |
| I2-03 | Focus target detached by rerender | Fixed — tests and browser check | Restore by stable control identity with fallback; Escape returned focus to Settings in Edge | Screen reader acceptance |
| I2-04 | Modal rerender loses license draft | Fixed — regression tested | Preserve draft, selection and focused input; clear draft on close | No provider integration changed |
| I2-05 | Forged cache grants Pro | Deferred — mandatory, special approval | Entitlement implementation unchanged per owner direction | Approve licensing architecture before paid launch |
| I2-06 | Malformed expiry becomes lifetime | Deferred — mandatory, special approval | Licensing schema unchanged | Approve strict entitlement schema and migration |
| I2-07 | Corrupt settings hide valid shortcuts | Fixed — regression tested | Parse each persisted setting independently | Retain regression |
| I2-08 | Duplicate/reserved saved shortcuts | Fixed — regression tested | Canonical validation; reject reserved combinations; deterministic collision swaps | Native keyboard/layout acceptance |
| I2-09 | Toolbar bounds stale on collapse/initial render | Implemented — native verification pending | Measure/clamp after render; notify bounds in both modes; include open popovers | Mixed-DPI edges, orientation and hover hit testing |
| I2-10 | Local/global shortcut ambiguity | Partial | UI explains fixed system bindings; local native duplicates suppressed; persisted validation reserves them | Native conflict reporting and collision/double-delivery acceptance |
| I2-11 | Editable/IME/modifier hotkey leakage | Implemented — broader acceptance pending | Early composition/default-prevented guard; inherited editable checks; modified brackets excluded | IME and plaintext-only/nested editor acceptance |
| I2-12 | Pointer ownership and cancellation | Fixed — regression tested | Track pointer ID and capture; cancel on blur/cancel/lost capture; ignore unrelated pointers; exclude controls from context gestures | Real stylus/multi-touch and outside-window release |
| I2-13 | Desktop pixels absent from capture/loupe | Pending — native implementation | Existing output still samples app canvases only | Implement native desktop capture, overlay exclusion and DPI mapping; verify source pixels |
| I2-14 | Product/revocation validation missing | Deferred — mandatory, special approval | No provider IDs requested or invented | Approve provider integration and lifecycle contract |
| I2-15 | Expiry leaves active effects | Deferred — mandatory, special approval | Paid-state lifecycle unchanged | Approve expiry/offline policy and implement transitions |
| I2-16 | Mask called blur; privacy unproven | Pending | Opaque renderer remains; no screen-share privacy certification | Correct product copy and test supported sharing/export paths before privacy claims |
| I2-17 | Concurrent license mutations | Deferred — mandatory, special approval | Activation/deactivation semantics unchanged | Approve integration then serialize operations and test stale responses |
| I2-18 | Click-through transition races | Implemented — native verification pending | Serialize native requests; Rust remains cursor-ignore authority; suppress stale focus after disposal/state change | Stress modal/Glass/hover/tray transitions on Windows |
| I2-19 | Undo Clear missing | Fixed — regression tested | Six-second Undo Clear action uses history; later drawing invalidates stale toast; generation guards timers | Real pointer UX smoke test |
| I2-20 | Updater pipeline incomplete | Pending — integration | No signed manifest/artifact pipeline or update permissions added | Configure trusted signing, artifacts and manifest together; test N to N+1 and invalid signatures |
| I2-21 | Save destination authorization and broad capabilities | Partial | Capabilities narrowed from wildcard to main window | Native dialog-bound write authorization, payload validation and overwrite/path tests |
| I2-22 | Malformed diagnostic logs | Fixed — regression tested | Filter invalid levels/categories/messages/timestamps; retain valid sanitized entries | Retain corrupted-storage regression |
| I2-23 | Diagnostic sensitive data | Partial — minimization tested | Bound recursive data; redact common secrets/email/user paths before storage/export/console; preview before copy; cycle/BigInt safe | Review privacy copy and unusual secret formats; sanitizer is not an anonymity guarantee |
| I2-24 | Listener/timer teardown | Partial — regression tested | Lifecycle ownership in app/hotkeys/toolbar/canvas; cancel timers/frame; clean native registrations; dispose regression | HMR bootstrap and diagnostics singleton lifecycle review; native teardown stress |
| I2-25 | Unsafe release gates | Partial | Missing installer/portable outputs fail build step; upload absence is error; tagged releases created as drafts | CI execution, version consistency, signed update manifest gates and final release review |
| I2-26 | Setup script false success | Implemented — parser validated | Stop on errors; require rustup; check winget/rustup exit codes; distinguish reboot-required code | Exercise missing-command/failure/reboot paths in isolated Windows environment |
| I2-27 | Tier promises disagree | Deferred — mandatory, special approval | Pricing/tier policy unchanged | Approve one feature entitlement matrix |
| I2-28 | Licensing and product docs inconsistent | Pending; commercial terms require special approval | Historical report retained; current status explicitly disclaims certification | Align feature claims with implemented capture/redaction; owner approves license/EULA terms |
| I2-29 | Commerce migration | Deferred — mandatory, special approval | No checkout/provider changes | Approve provider and checkout migration before paid launch |
| I2-30 | Keyboard and accessibility gaps | Partial — browser and test evidence | Semantic collapsed/logo buttons; labels/pressed states; section group; focus restoration; Enter expands pill in Edge | Full keyboard, screen reader, zoom/contrast and popover focus acceptance |
| I2-31 | Native and visual acceptance | Pending | Browser confirms settings open/Escape focus and collapse/Enter expansion only | Native Windows build, installer, clipboard/export, tray, multi-monitor/DPI, GPU recovery and visual matrix |
| I2-32 | Performance acceptance | Pending | No dependencies added; bounded diagnostic data and explicit lifecycle cleanup | Measure idle CPU/memory and long-session input/render latency against iteration 1 on same hardware |

## Validation for this fix pass

- `npm test`: **93 passed across 12 files**, including gesture interruption, pointer ownership, focus, draft preservation, settings recovery, Undo Clear, disposal, shortcut validation and diagnostics recovery/minimization.
- `npm run build`: TypeScript and Vite pass. Main JS is 120.14 kB / 30.20 kB gzip. Earlier iteration 1 build was approximately 112.10 kB / 27.74 kB gzip; this is a size increase, not measured runtime degradation.
- Edge local preview: settings open, Escape dismisses and returns focus, collapse moves focus to pill, Enter expands and returns focus to logo. This is not full visual or native testing.
- PowerShell setup script syntax parsed successfully. Setup was not run and no system toolchain was installed.
- Cargo is unavailable on PATH. Native build, installer/update signing, real screen capture, GPU recovery, live commerce, and remote CI were not executed.
- Passing mocks does not prove no UI/UX regressions or performance degradation. Outstanding acceptance work is deliberately open.

## Next work in order

1. Establish a working native Rust/MSVC build and Windows smoke-test baseline (I2-31).
2. Implement true desktop capture and secure native export; validate mask/output promises (I2-13, I2-16, I2-21).
3. Verify native interaction boundaries, shortcuts, display/DPI, focus and teardown (I2-09–12, I2-18, I2-24, I2-30).
4. Complete signed updater/release pipeline and run CI plus installer/update acceptance (I2-20, I2-25–26).
5. Run same-machine performance and extended-session tests; align documentation with actual supported behavior (I2-23, I2-28, I2-32).
6. Separately obtain special approval for mandatory paid-launch licensing/payment work (I2-05–06, I2-14–15, I2-17, I2-27, I2-29 and commercial terms in I2-28).

---

# Historical audit — before iteration 2 fixes

The remainder is preserved as original evidence about iteration 1. Its status labels, test counts, line references and statements that no fixes were made describe that earlier audit only. Use the current table above for planning.

# Bug iteration 2 — verification audit and pending-work register

**Review date:** 28 November 2026  
**Reviewed branch:** `codex/bug-iteration-1`  
**Reviewed commit:** `87b8ca8` — `after all this`  
**Inputs:** `BUG_ITERATION_1.md`, `chatgpt_feature.md`, current implementation, regression tests, native configuration, and build/release scripts.  
**Scope:** verification and a detailed pending-work report. No application fixes are made by this audit. “Iteration 2” is this report, not a claim of a completed second fix release.

## Verdict

**No — all bugs are not fixed.** Iteration 1 contains useful fixes, but some “fixed” statements are broader than the implementation supports. Several large known gaps remain unchanged, and targeted checks reproduced additional problems in dialog state, focus, settings, and licensing.

The existing suite still passes **76 tests across 10 files**, and the frontend production build passes. Those results establish the tested behavior, not complete product correctness or native Windows readiness.

**Nine targeted audit probes also passed by reproducing existing defects.** Their assertions intentionally checked the broken behavior listed below; they are not nine additional successful feature tests. A temporary probe suite used the existing happy-dom/Canvas/native mocks and directly exercised application handlers where appropriate. It was removed after the audit so these defect-presence assertions do not become misleading permanent regression tests.

## Evidence and status definitions

| Label | Meaning |
| --- | --- |
| Fixed within tested scope | Implementation addresses the narrow issue and existing regression assertions support it; this is not whole-feature certification |
| Implemented / unverified | Code exists, but the required runtime/device/visual acceptance test has not been performed |
| Partial | Some behavior is corrected but an important related path still fails or remains unsupported |
| Pending — reproduced | An audit probe reproduced the remaining behavior |
| Pending — code confirmed | The missing or defective path is directly visible in the implementation; no claim of native reproduction |
| Pending — decision/integration | Needs real configuration, product-policy decisions, external services, or a larger implementation |

Priorities: **P0** blocks selling the corresponding promise or creates a serious entitlement/privacy issue; **P1** affects core reliability or user workflows; **P2** affects usability, maintainability, or edge cases. A new enhancement is distinguished from a defect.

Validation limits:

- `npm test`: 76/76 passed; `npm run build`: TypeScript and Vite passed using installed dependencies, not a new clean dependency install.
- Targeted audit: 9/9 defect-presence probes reproduced the specified behaviors.
- `cargo` is still unavailable through the current shell. No native build, installer, GPU recovery, multi-display, real clipboard, updater, or screen-sharing acceptance was executed.
- No new visual browser session was run in this audit; the previous preview connection attempt failed.
- No real purchase/activation/refund or remote CI run was performed.
- No fresh external commerce or legal verification is included. Provider migration is carried forward from the earlier report and must be reconfirmed before implementation.

## 1. Recheck of every iteration 1 fix claim

The rows follow the 27 bullets in iteration 1. Related pending IDs refer to the detailed register below.

| # | Iteration 1 claim | Audit status | Evidence and qualification | Remaining work |
| --- | --- | --- | --- | --- |
| 1 | Dialogs no longer permit drawing behind them | **Partial** | `src/main.ts:onPointerDown` blocks new strokes, but `onPointerMove`/`onPointerUp` continue an existing gesture after `openModal()` | I2-01 |
| 2 | Open/close restores Glass Mode | **Implemented / unverified natively** | `openModal`, `closeHelpModal`, and `setGlassState` preserve the logical flag; Rust/frontend transitions remain asynchronous | I2-18, I2-31 |
| 3 | Escape closes modal without overriding restored mode | **Fixed within inspected modal path** | Escape action returns after `closeHelpModal`; logical mode restoration is tested. Escape during a drawing gesture remains broken | I2-02 |
| 4 | Accessible semantics, entry/return focus, Tab wrapping, rerender focus | **Partial** | Dialog role/label and Tab logic exist. The original toolbar focus target is destroyed during rerender; input contents are not preserved | I2-03, I2-04, I2-30 |
| 5 | Typing/editing and IME do not trigger drawing | **Partial** | Input/textarea/select and `[contenteditable="true"]` are filtered; bare/empty and `plaintext-only` contenteditable elements are not included. Modal handling precedes the composition guard | I2-11 |
| 6 | Toolbar keyboard activation/navigation preserved | **Implemented / incomplete accessibility** | Buttons retain Space/Enter/Tab behavior, but collapsing converts the control into an unfocusable clickable div; rerenders also remove focused buttons | I2-03, I2-30 |
| 7 | Right button no longer draws or stamps a badge first | **Fixed within tested pointerdown scope** | `e.button !== 0` returns early. Multi-pointer ownership and context-menu behavior outside the canvas still need attention | I2-12 |
| 8 | Shortcut collision does not stop later registrations | **Implemented / unverified natively** | Per-binding try/catch now exists. There is no native collision acceptance test or user-facing conflict indicator | I2-10, I2-31 |
| 9 | Shift+letter and alternate redo work | **Fixed within tested shortcut scope** | Parser/redo tests cover the reported cases. Scope differences between local/global shortcuts remain | I2-10 |
| 10 | Reserved recovery/navigation keys cannot be rebound | **Partial** | UI rejects five exact shortcuts, but persisted settings bypass that rule; duplicates are accepted; global reserved combinations are not covered | I2-08, I2-10 |
| 11 | Opaque redaction replaces translucency | **Fixed within renderer scope** | `renderBlur` uses `#0f172a`, with a regression assertion. This is not actual blur and does not prove protection when the overlay is absent from shared output | I2-16, I2-31 |
| 12 | Highlighter width and explicit zero alpha preserved | **Fixed within tested scope** | Scratch rendering now passes widened width; nullish alpha default preserves zero | No remaining defect demonstrated for these two changes |
| 13 | Context restoration recovers ink | **Implemented / unverified on GPU** | Both visible canvases call `handleResize` on context restoration. A real GPU-loss/restoration test was not performed | I2-31 |
| 14 | Settings validated and toolbar restored in viewport | **Partial** | Basic schema/finite checks exist. Independent settings share one parse try/catch; shortcut validation is incomplete; initial clamping happens before toolbar rendering determines dimensions | I2-07, I2-08, I2-09 |
| 15 | Dynamic content escaped | **Implemented for named paths** | `escapeHtml` is applied to diagnostic text, license/device values, update status, display names and shortcut labels. This is not a complete security review; stored log shape is still unvalidated | I2-22 |
| 16 | Logging control accurately describes local behavior | **Fixed in the settings label** | Label explains local activity and continued error logging. EULA/anonymization claims and diagnostics sanitization are still unresolved | I2-23, I2-28 |
| 17 | Public demo-license bypass removed | **Fixed within tested scope** | Both demo keys are rejected; activation tests use mocked provider responses. Other local entitlement bypasses remain | I2-05 |
| 18 | Bad activation/expiry rejected; timeout added | **Partial** | Missing instance, disabled status, and past expiry have tests; 15-second timeout exists. Expected product identity and full response schema are not checked | I2-14 |
| 19 | Bad cached entitlement cannot unlock; locked startup tools normalized | **Partial** | Startup and drawing check `isToolLocked`, but forged syntactically valid cache unlocks Pro, and non-string expiry is normalized to no expiry | I2-05, I2-06, I2-15 |
| 20 | Failed deactivation retains license; success disables effects | **Fixed within mocked scope** | Failure/retry tests preserve instance details; successful handler resets pen/spotlight/zoom. Concurrent requests and live provider lifecycle remain unverified | I2-17 |
| 21 | Device naming tolerates storage failures and uses UUID | **Implemented** | Storage access is caught and new names use `crypto.randomUUID`. It is still a local installation identifier, not a secure device fingerprint | I2-05 |
| 22 | Snapshot asynchronous failures and outcomes handled | **Fixed within tested encoding-failure scope; native acceptance pending** | Async `toBlob` failure is caught, export is serialized, cancellation and clipboard failures have distinct messages | I2-31; missing desktop pixels are I2-13 |
| 23 | PNG encoded once, byte reuse, URL revocation | **Implemented** | One `toBlob` path; shared native bytes; browser URL cleanup. No measured end-to-end performance guarantee | I2-32 |
| 24 | Visible focus and reduced motion added | **Implemented / visually unverified** | CSS rules exist. Reduced-motion CSS does not disable canvas laser animation, and not every control is keyboard accessible | I2-30, I2-32 |
| 25 | README image fixed | **Fixed** | README references tracked `docs/assets/hero-showcase.png` | No remaining issue for this link |
| 26 | Build helpers portable and detect failures | **Partial** | Hardcoded paths removed and native exit codes checked. PowerShell command-not-found paths are not made terminating; a stale exit code can still lead to misleading success | I2-26 |
| 27 | Node 24 aligned; native CI check added | **Implemented / CI result unverified** | Workflow contains `cargo check --locked`; native checks were not run locally or remotely in this review | I2-25, I2-31 |

## 2. Detailed pending-bug table

### A. Reproduced defects — address first in the next fix pass

| ID | Priority | Status / evidence | Reproduction and actual result | Impact | Required fix and closure test |
| --- | --- | --- | --- | --- | --- |
| I2-01 | P1 | **Pending — reproduced**. `src/main.ts:351`, `:418`, `:467`, `:813` | Begin pen gesture in Draw Mode; open settings before release; move and release. A stroke containing the subsequent point is committed behind the modal | Dialog isolation is incomplete and presentations can acquire unwanted marks | On entering a modal, finish or cancel the active gesture under a defined policy; block further gesture events. Test pen, eraser, laser, pointercancel, and modal entry while held |
| I2-02 | P1 | **Pending — reproduced**. `src/main.ts` Escape action and `onPointerUp` | Start drawing; invoke Escape; release pointer. `isDrawing` stays true after Escape and the preview is committed | Advertised cancellation does not cancel the current stroke | Centralize gesture cancellation: clear preview/timer/points, settle eraser history, end laser, and reset ownership. Escape followed by pointerup must not add a cancelled stroke |
| I2-03 | P1 | **Pending — reproduced**. `src/main.ts:813`, `:866`; `src/ui/toolbar.ts:render` | Focus toolbar Help button, open modal, close it. Opening calls `setGlassState`, which rerenders toolbar and detaches the saved element. Focus does not return to the replacement Help button | Keyboard users lose their place despite the iteration 1 focus-return claim | Save a stable control ID/action, resolve the new node on close, and use a fallback when it no longer exists. Verify opening by mouse and keyboard |
| I2-04 | P1 | **Pending — reproduced**. `src/main.ts:877`, updater checks | Enter part of a license key; rerender the modal. Input becomes empty. Background update checks and other async paths call this renderer | Lost typing and potential repeated activation during rerenders | Preserve draft values, selection, focus and request/busy state, or update only affected UI regions. Test rerender during typing and a pending activation |
| I2-05 | P0 | **Pending — reproduced**. `src/licensing/licenseManager.ts:loadFromStorage`, `isPro` | Cache `{isPro:true, licenseKey:'fabricated-key', instanceId:'fabricated-instance', expiresAt:null}`; reload state. Pro returns true without a provider call | Paid entitlement remains locally forgeable; removal of demo keys is not sufficient | Implement authenticated/verifiable entitlement state and an explicit offline policy. Do not treat moving the same unsigned boolean to Rust as adequate. Test altered cache and legitimate offline use |
| I2-06 | P1 | **Pending — reproduced**. `LicenseManager.loadFromStorage` | Set a non-string expiry such as `123` in otherwise Pro-shaped cached data. Loader converts it to `null`; Pro returns true | Malformed expiry becomes lifetime access, contradicting the malformed-cache claim | Distinguish absent/null lifetime expiry from invalid types/values; reject or revalidate invalid cache. Add null, numeric, object, empty-string and invalid-date cases |
| I2-07 | P2 | **Pending — reproduced**. `src/main.ts:1691` | Store malformed JSON in `inkova_settings` and a valid `{pen:'j'}` in `inkova_shortcuts`. Loading settings leaves pen at default `p` | Corruption in one independent storage entry discards valid preferences in another | Parse and recover each key independently. Test one corrupt record with the other intact, in both directions |
| I2-08 | P2 | **Pending — reproduced**. `src/ui/safety.ts:validShortcuts`; `HotkeyManager.updateShortcuts` | Validate `{pen:'space', highlighter:'space'}`. Both survive validation, despite being a reserved gesture and a duplicate | Restored settings bypass UI protections; the lookup silently resolves duplicates and tools may become unreachable | Use one canonical shortcut validator for UI/load/import, with reserved keys, valid grammar, and deterministic conflict handling. Test duplicate and reserved bindings |
| I2-09 | P1 | **Pending — reproduced in part / code confirmed in part**. `src/ui/toolbar.ts:96`, `:103`, `:235` | Probe shows collapse never calls `notifyBounds` because collapsed rendering returns early. Separately, initial position is clamped before the toolbar is rendered and measured | Native hit-test bounds can remain expanded; restored toolbar can overflow until later layout activity | Render/measure then clamp, notify on both collapsed and expanded states, and account for popovers. Probe both bounds changes; verify edge positions and click-through on native Windows |

### B. Additional code-confirmed gaps and incomplete fixes

| ID | Priority | Status | Evidence / trigger | Impact | Required fix and acceptance |
| --- | --- | --- | --- | --- | --- |
| I2-10 | P1 | Pending — code confirmed | `src/ui/hotkeys.ts` registers fixed global accelerators, while `updateShortcuts` updates only the local lookup. UI permits conflicts with global combinations; each registration error is console-only | A customized shortcut can behave differently with another app focused; local/global double delivery needs native testing | Clearly separate scopes or synchronize native bindings; validate conflicts; show failures. Test local and background invocation exactly once |
| I2-11 | P2 | Partial input isolation — code confirmed | Hotkey filter matches only `[contenteditable="true"]`, not all editable elements. Modal branch runs before `e.isComposing`. Bracket width fallbacks ignore modifiers | Editing/composition or modified shortcuts may still trigger unintended behavior | Use effective editable state, guard composition first, respect modifiers/defaultPrevented. Add empty-attribute/plaintext-only editing and composition tests |
| I2-12 | P1 | Pending — code confirmed | Drawing has no active pointer ID/capture; any pointerup finishes the gesture and pointercancel calls the commit path. Context-menu badge action does not exclude toolbar targets | Multi-touch, interrupted drawing, or unrelated pointer events can terminate/change strokes | Own each gesture by pointer ID and define cancel behavior. Test simultaneous pointers, out-of-window release, right-click controls and cancellation |
| I2-13 | P0 | Pending — code confirmed | `src/engine/canvas.ts:818` samples `mainCanvas`; `src/main.ts:725` composites only app content | Desktop loupe and desktop screenshot promises are still unmet | Native capture/composition with overlay exclusion, display mapping and error handling; verify underlying application pixels and DPI alignment |
| I2-14 | P0 | Partial licensing — code confirmed | Activation checks status/instance/expiry but not expected store/product/variant, and there is no validation/revocation lifecycle | A successful unrelated-product entitlement response is not rejected; disabled/refunded cached licenses can remain usable | Configure expected product identity and validate lifecycle with bounded offline grace. Test wrong product, refund, revocation and network outage |
| I2-15 | P1 | Partial expiry enforcement — code confirmed | `isPro()` evaluates expiry only when called; active spotlight/zoom are not subscribed to entitlement expiry | An already running paid effect can continue after expiry while later tool selections are locked | Centralize entitlement changes and immediately normalize active tools/effects at policy boundaries; test expiry while each effect is active |
| I2-16 | P0 for privacy claim | Partial redaction — code confirmed / sharing unverified | `renderBlur` is an opaque mask, but UI/README still call it blur and market concealment of secrets. No native capture/sharing acceptance exists | User may assume protection in a window-share mode that omits Inkova | Name mask accurately; verify supported capture modes and flattened output; publish limits. Opaque fill alone is not proof of meeting privacy promises |
| I2-17 | P1 | Pending — code confirmed | Activation disables only the current DOM button, which rerenders can replace; deactivation has no operation lock; license manager has no mutual exclusion | Concurrent operations can create extra activations or overwrite/reset state out of order | Serialize license mutations and persist busy state across UI renders; test delayed overlapping activation/deactivation and retry |
| I2-18 | P1 | Pending — native race risk | `src/main.ts:691` awaits imports/invocations then directly changes cursor ignore state; toolbar hover and Rust polling also change it | Out-of-order state transitions can cause a native/UI mismatch; this was not natively reproduced | Single authority or serialized/versioned transitions; stress rapid Glass/dialog/drag/show-hide operations with native assertions |
| I2-19 | P2 | Pending — code confirmed | `handleClear` records history and empties strokes but does not call a recovery toast; `HistoryManager.undoClear` has no visible clear-toast integration | README's six-second “Undo Clear” UI is absent although Ctrl+Z history works | Implement the advertised recoverable toast or correct the promise. Test timeout, a second edit, Ctrl+Z and toast action without duplicate restores |
| I2-20 | P1 | Pending — code confirmed | `src-tauri/tauri.conf.json` disables updater artifacts; capabilities omit updater permissions; release workflow lists but does not generate `latest.json` | Updater UI is not backed by a complete release path | Configure permissions, signatures/artifacts and manifest together; require version N→N+1 update/install/restart and bad-signature tests |
| I2-21 | P1 | Pending — code confirmed | Native `save_snapshot_native` accepts an arbitrary absolute image path with substring checks and directly writes supplied bytes; main capability targets `*` | Destination authorization/payload scope are broader than the intended user-approved PNG export | Bind writes to approved destinations, validate size/format/path, narrow permissions, and test traversal/aliases/overwrite handling. No exploit was executed in this audit |
| I2-22 | P2 | Pending — code confirmed | `DiagnosticsManager.loadState` checks only that stored logs are an array; `renderDiagnosticsTab` dereferences entry fields | A corrupt log entry such as `null` can break diagnostics rendering | Validate each entry and discard invalid records; test mixed valid/invalid persisted logs and recovery |
| I2-23 | P1 | Pending — privacy gap | `trackError` stores arbitrary messages/stacks/details and export includes them without sanitization; EULA promises anonymized diagnostics | Reports can contain sensitive strings even though the UI safely escapes HTML | Define data fields, redact secrets/identifiers, offer report preview, and align documentation. Test seeded fake secrets in error data |
| I2-24 | P2 | Pending — lifecycle gap | App/toolbar/hotkeys install global listeners without disposal; tests recreate apps and clear DOM without removing handlers | HMR/reinitialization can duplicate actions; test isolation is weaker than it appears | Add explicit teardown of listeners/timers/subscriptions and use it in tests. One event must invoke one active app after recreate/dispose |
| I2-25 | P1 | Pending — release validation | CI now checks native compilation, but release publishing is automatic/non-draft; missing artifacts can warn, and no native acceptance gate exists | A green frontend build can still yield an incomplete or broken public package | Require all expected artifacts and native smoke results before promotion; validate versions/signatures/manifest and upgrade retention |
| I2-26 | P2 | Partial setup error handling — code confirmed | `scripts/setup-windows-build-tools.ps1` lacks terminating error policy and rustup availability check; `$LASTEXITCODE` checks alone do not cover command-not-found reliably | Setup may continue with misleading completion after missing prerequisites | Check commands explicitly, make critical failures terminating, capture native codes, distinguish restart-required success, and test missing-command/install-failure paths |
| I2-27 | P1 | Pending — product policy | Multi-display routes remain ungated while README sells them as Pro; purchase copy describes unwatermarked 4K export although export follows canvas dimensions and is free | Checkout expectations and behavior disagree | Decide one tier matrix, implement consistently or correct copy; test toolbar/hotkey/tray routes without adding a silent new paywall |
| I2-28 | P1 | Pending — policy/docs | MIT license, restrictive EULA, contribution terms and commercial rights differ; README still overstates capture/blur/pressure/adjustability and the old bug tracker says certified | Buyers and contributors cannot rely on a single accurate contract/feature description | Owner/legal review plus a verified feature-to-copy checklist; update all affected public and internal documents |
| I2-29 | P1 | Pending — decision/integration | Commerce endpoints and playbook remain provider-specific; provider continuity was flagged in the earlier review, not solved by this branch | Purchase/fulfillment continuity and existing customers' entitlements remain an open launch dependency | Confirm provider/account status, choose supported checkout/fulfillment, plan migration and verify purchase→activation→refund without losing existing access |
| I2-30 | P2 | Partial accessibility — code confirmed | Collapsed toolbar/logo uses clickable div/span; modal tab semantics/selected states are incomplete; blanket `user-select:none` persists | Some visible controls cannot be reached/understood with keyboard or assistive technology | Semantic buttons, focus retention, accessible labels/states, text selection where appropriate; complete keyboard-only and screen-reader checks |

### C. Validation gaps — do not call these fixed or confirmed runtime failures

| ID | Priority | Status | What is missing | Required acceptance evidence |
| --- | --- | --- | --- | --- |
| I2-31 | P1 | **Unverified — native/visual** | Installer, actual WebView/Canvas rendering, clipboard, tray, click-through, shortcut collisions, multi-monitor, sleep/resume, GPU recovery, real licenses, sharing and updates | Recorded pass/fail results on supported Windows versions, clean standard-user install, 100/125/150/200% DPI, mixed monitors, and intended sharing/recording applications |
| I2-32 | P1 | **Unverified — performance** | No measured latency, working set, CPU, battery, sustained drawing or sharing-load comparison against pre-iteration baseline | Same hardware/scenarios before and after; report frame-time/latency distributions, idle CPU, peak memory and long-session trends. Bundle size/build time are not runtime benchmarks |

## 3. Adjacent improvements from the original review that remain open

These should not inflate a “bug fix” count. Some are product enhancements or maintainability work, but they still affect readiness.

| Item | Classification / current status | Next action |
| --- | --- | --- |
| Autosave and crash/session recovery | Feature absent; settings persist, annotations do not | Define privacy/retention behavior, versioned storage and recovery UX |
| Selection, move/resize/recolor, editable text | Feature expansion | Prioritize from pilot workflows and keep edits undoable |
| Pen pressure, palm rejection, coalesced input | Advertised capability not fully implemented; constant pen width remains | Correct promises first, then implement and test with hardware |
| Adjustable spotlight/loupe/laser parameters | Feature gap; several renderer values remain hardcoded | Define supported controls, persistence and rendering tests |
| Per-monitor annotation policy and unplug handling | Design and native reliability work | Decide transfer versus independent canvases; test topology changes |
| Radial menu edge placement and customization | UX enhancement / edge-case work | Verify all slots remain visible/reachable near each monitor edge |
| History immutability | Maintenance risk; shallow snapshots and exposed stroke arrays remain | Add readonly/controlled mutation contract before object editing |
| Version/feature metadata centralization | Maintenance work | Remove duplicated labels, entitlements and hardcoded version text |
| Architecture split of large application controller | Maintenance work | Separate input/dialog/export/native/license services incrementally |
| Signing, portable guarantees, verified Winget identity | Distribution work, unverified | Verify signed executable/installer, runtime dependencies and actual package listing |
| Dependency scanning and private security reporting | Operational work | Add scans, review results, and publish a reporting channel; no vulnerability claim is made here |
| Onboarding, presets, pages and richer export | Product enhancements | Validate demand after core reliability gates |
| Team administration and additional platforms | Expansion | Require actual demand and a supported deployment/platform plan |

## 4. Recommended iteration 2 implementation order

| Order | Work package | IDs | Dependencies | Done when |
| --- | --- | --- | --- | --- |
| 1 | Input/gesture and modal correctness | I2-01–04, I2-09, I2-11–12 | None for browser-level fixes; native bounds validation later | Gesture cancellation, focus return, input retention and toolbar bounds have failing-then-passing regression tests |
| 2 | Settings and keyboard reliability | I2-07–08, I2-10, I2-19, I2-24, I2-30 | Scope decision for global rebinding | Corrupt settings recover independently; bindings are valid; callbacks do not accumulate; accessible recovery works |
| 3 | Entitlement trust/lifecycle | I2-05–06, I2-14–15, I2-17 | Product identifiers, offline policy and commerce architecture | Forged/wrong-product/expired/revoked entitlements fail appropriately while valid offline buyers keep documented access |
| 4 | Native capture, privacy, security and updates | I2-13, I2-16, I2-18, I2-20–23 | Native toolchain, signing/configuration, supported capture policy | Native acceptance proves capture alignment, opacity in supported outputs, safe writes, recovery and update lifecycle |
| 5 | Build/distribution and claim reconciliation | I2-25–29 | Owner/provider/legal decisions for relevant rows | Real purchase journey and release gates work; documentation accurately describes the distributed product |
| 6 | Release acceptance | I2-31–32 | Earlier packages complete | Native/visual/performance evidence is recorded; outstanding failures are triaged before distribution |

## 5. Required corrections to the iteration 1 status wording

Treat `BUG_ITERATION_1.md` as a historical implementation summary, not as certification. In particular:

- “Dialogs no longer permit drawing behind them” is only true for **starting a new stroke**, not an already active gesture.
- “Focus return” is **not complete** when the original toolbar element has been replaced.
- “Malformed cached entitlements do not unlock tools” is **not generally true**; wrong-type expiry and forged cache were reproduced.
- “Settings validated” covers only basic fields and strings; it does **not** cover reserved/duplicate shortcuts or independent corruption recovery.
- “Toolbar positions clamped” does **not** establish correct initial layout, collapsed native bounds, or all display transitions.
- “CI native check added” describes workflow code; it is **not evidence of a successful native build or acceptance run**.
- “No performance degradation/no UI issues” cannot be certified from the available tests. The passing suite coexists with the reproduced defects above.

Iteration 2 remains an **open backlog**, not a completed fix release. Close each row only after its stated acceptance condition is satisfied, and record the fixing commit plus verification environment.


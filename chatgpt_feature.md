# Inkova: project review, improvement backlog, and market-readiness plan

Review date: **28 November 2026**. Repository version: **0.1.9**.

## 1. Executive assessment

Inkova has a credible foundation for a Windows screen-annotation product: useful drawing tools, attractive toolbar styling, an expressive laser pointer, quick tool switching, and deliberate recovery from common presentation mistakes. The strongest product direction is **helping people explain software clearly during live demonstrations**.

The current repository is suitable for continued development and a carefully scoped pilot. It is **not ready to sell with all the promises currently made in the README and purchase screen**. The most urgent work is product correctness and buyer trust, followed by payment/licensing reliability and real Windows acceptance testing. More drawing tools alone will not solve these problems.

The highest-priority findings are:

1. The advertised desktop magnifier magnifies only Inkova's canvas. Snapshot export similarly does not capture the underlying desktop.
2. The advertised privacy blur is a 90%-opaque rectangle, not actual blur or fully opaque redaction.
3. Production licensing accepts public demo keys and trusts editable local storage; activation does not verify the purchased product's identity.
4. The updater UI exists, but updater permissions and release-artifact production are incomplete.
5. The chosen commerce provider has announced a shutdown timetable; the launch playbook needs immediate revision.
6. Paid-feature claims, MIT licensing, EULA restrictions, and commercial-use messaging disagree.
7. Automated tests pass, but they do not validate the packaged desktop experience.

## 2. Scope, evidence, and limitations

Reviewed the application orchestration, canvas renderer, history, shape recognizer, toolbar, radial menu, shortcuts, licensing, diagnostics, Rust host, Tauri configuration/capabilities, test suites, dependency manifests, CI/release workflows, build helpers, README, context and naming brief, bug tracker, contribution guide, EULA, and license. Also inventoried the documentation images, icons, template assets, and standalone UI mockup. The mockup and marketing assets are not evidence that a feature works in the executable.

Validation performed:

| Check | Result | Meaning |
| --- | --- | --- |
| `npm test` | **57 tests passed across 9 files** | Existing automated assertions pass |
| `npm run build` | **Passed** | TypeScript checking and Vite production bundling succeed |
| Native build availability | `cargo` unavailable on the current shell PATH | Native compilation and installer validation were not performed |
| Desktop/manual acceptance | Not performed | No claim of verified DPI, capture, screen sharing, tray, or installer behavior |
| Checkout/account operations | Not performed | Live merchant configuration, actual purchases, refunds, and device limits remain unverified |

Tests and build used the existing installed dependencies, not a fresh `npm ci`. No vulnerability audit or penetration test was performed. This is a code/product review, not security certification or legal advice. Recommendations below are distinguished from directly observed code gaps; suspected UI problems need reproduction in the native runtime.

Priority convention: **P0** = resolve or remove the corresponding promise before charging customers; **P1** = early paid-release reliability; **P2** = differentiated product growth; **P3** = optional expansion. Effort estimates are relative: S = localized, M = several components, L = native/cross-cutting work. They are not delivery commitments.

## 3. What the project already does well

| Strength | Evidence | Why it matters / what to preserve |
| --- | --- | --- |
| Clear, frequent-use problem | Overlay drawing, presentation effects, click-through | Users can explain existing applications without rebuilding content in another editor |
| Useful free drawing foundation | `src/types.ts`, `src/engine/canvas.ts` | Pen, highlighter, arrows, shapes, text, eraser, and backdrops make a usable base product |
| Persistent and transient canvases | `CanvasEngine` | Separates committed ink from previews, spotlight, and fading effects |
| Event-driven animation sleep | `renderFxFrame`, `wakeAnimationLoop` | Stops the frontend animation loop when there is nothing to animate |
| Smooth curve rendering | `renderPen` | Midpoint quadratic curves improve mouse-drawn lines |
| Distinctive laser treatment | Laser lifecycle and layered neon rendering | A visually demonstrable feature for live presenters and short marketing videos |
| Deliberate highlighter compositing | Scratch canvas in `renderHighlighter` | Avoids repeated alpha blending within a single stroke; separate strokes can still overlap |
| Recoverable destructive actions | `HistoryManager`, clear recovery | Undo/redo and undo-clear reduce presentation mistakes |
| Gesture-level eraser history | `src/main.ts` eraser batching | A single erase gesture can be undone coherently |
| Geometric recognition | `recognizer.ts` | Line, rectangle, and ellipse recognition improves presentation clarity |
| Multiple input workflows | Toolbar, local shortcuts, radial menu | Supports discoverability and expert speed |
| Persistent preferences | `loadSavedSettings`, `saveSettings` | Keeps colors, widths, toolbar placement, and shortcut preferences |
| Native recovery paths | Rust tray and global shortcuts | Show/focus and emergency exit are valuable for a fullscreen click-through overlay |
| Display-switching foundation | Rust display enumeration and switching commands | Real groundwork exists, despite stale documentation saying otherwise |
| Diagnostics foundation | Bounded 60-entry local log and export | Supports troubleshooting without requiring screen uploads |
| Security improvements already present | Non-null CSP, Tauri capability files, export path checks | Better starting point than unrestricted defaults; still requires narrower authorization |
| Automated regression suite | Nine Vitest suites | Captures history, recognizer, renderer, shortcut, license, and workflow expectations |
| Build/release automation | GitHub Actions, checksums, installer configuration | Useful foundation for repeatable distribution |
| Lean frontend structure | TypeScript and Canvas; no large UI framework | Keep the small conceptual surface unless complexity justifies a framework |
| Existing product thinking | Bug tracker, launch plan, persona brief, contribution guide | Product, support, and distribution have been considered, even where documents need correction |

The frontend build produced approximately 108 kB for the main JavaScript chunk before compression. This is encouraging, but is not a measurement of desktop installer size, RAM, latency, or battery usage.

## 4. Launch blockers and concrete remedies

### P0-01 — Desktop capture, magnification, and export promises

**Observed:** `src/engine/canvas.ts:renderLoupe` samples `mainCanvas`. `src/main.ts:handleSnapshot` composites backdrops, stored strokes, and laser strokes. Neither obtains pixels from the underlying desktop. `BUG_TRACKER.md` already records this as FEAT-001, while the public copy describes a desktop loupe and broader screenshot workflows.

**Impact:** A buyer cannot magnify underlying code or save the demonstrated application with its annotations using these paths.

**Action:** Either explicitly ship annotation-only export and remove desktop-zoom promises, or implement a native capture service. Share captured frames between the loupe and screenshot compositor. Handle monitor identity, physical/logical coordinates, capture failures, and overlay exclusion to avoid recursive captures. Offer separate “annotations only” and “screen + annotations” exports. Make inclusion of spotlight/laser/UI deliberate.

**Acceptance:** A native screenshot contains a known underlying application plus correctly aligned ink at mixed DPI; a loupe visibly enlarges underlying text; capture failure is reported without falsely claiming success. **Effort: L.**

### P0-02 — Redaction must actually conceal information

**Observed:** `renderBlur` fills `rgba(15, 23, 42, 0.9)`. It neither blurs desktop pixels nor fully blocks them. The README recommends this feature for passwords, API secrets, and PII.

**Action:** Start with a fully opaque mask and accurately call it “Redact.” If decorative blur is later added, distinguish it from secure redaction. Flatten opaque masks into screen exports. Explain that an overlay only protects capture modes that actually include the overlay; sharing an underlying application window may exclude it.

**Acceptance:** High-contrast text beneath a mask is absent from the resulting composite pixels. Verify recorded output in each supported sharing mode. Include moving/resizing windows, display switching, and accidental mask removal in testing. **Effort: S for opaque rendering; M/L for complete capture assurance.**

### P0-03 — Production license entitlement is not trustworthy

**Observed:** `src/licensing/licenseManager.ts` accepts two hardcoded demo keys in the ordinary activation path; loads `isPro` directly from localStorage; stores license keys/customer details in plaintext; does not periodically validate; and does not check expected store/product/variant identifiers on activation. `expiresAt` is stored without enforcement. Device naming is a random local ID, not the machine fingerprint described in the brief.

**Action:** Remove production bypasses and use injected test fixtures. Validate provider responses against the expected product and entitlement. Define offline grace and revocation policies. Store sensitive activation material in appropriate native protected storage, and use a verifiable cached entitlement if offline licensing is required. Moving a boolean to Rust alone does not make licensing secure. Accept that locally running software cannot be made piracy-proof.

**Acceptance:** Demo keys fail in release builds; unrelated-product licenses are rejected; corrupt local state cannot simply grant Pro; expired/disabled/refunded cases follow documented rules; legitimate buyers can continue through temporary network outages. Provider response handling should follow its documented lifecycle, including validation. [Lemon Squeezy License API](https://docs.lemonsqueezy.com/api/license-api), [validation API](https://docs.lemonsqueezy.com/api/license-api/validate-license-key).

**Effort: M/L, coordinated with the provider migration below.**

### P0-04 — Commerce-provider continuity has become urgent

**Externally verified:** Lemon Squeezy's 16 November 2026 announcement says new store sign-ups are closed and payment processing stops on **31 March 2027**. It also warns that migration is not a like-for-like replacement and depends on business eligibility. [Official shutdown announcement](https://www.lemonsqueezy.com/blog/saying-goodbye-to-lemon-squeezy).

**Impact:** `src/licensing/config.ts`, `LicenseManager`, and `LAUNCH_PLAYBOOK.md` depend directly on this provider. A new launch cannot assume the old setup instructions remain viable.

**Action:** Confirm whether an active store already exists. Select a viable commerce arrangement for the actual business entity and selling countries; verify checkout, tax handling, payouts, refunds, fulfillment, and license management separately. Introduce a provider adapter and a product-owned entitlement contract. If customers already exist, preserve their purchases and map old entitlements to new ones. Do not assume license API continuity from a payment migration announcement; confirm it explicitly.

**Acceptance:** A controlled purchase delivers a valid license, activates the app, produces the expected receipt, and can be refunded and reconciled. Existing customers retain access through migration. Test failure/retry and duplicate webhook handling if a backend is introduced. **Effort: M/L.**

### P0-05 — Updater wiring and release outputs are incomplete

**Observed:** `src-tauri/tauri.conf.json` sets `createUpdaterArtifacts: false`; capabilities contain no updater permission. `.github/workflows/release.yml` lists `latest.json` for upload but contains no manifest-generation step. The UI calls `check()` and `downloadAndInstall()` regardless.

**Action:** Grant the needed updater capabilities, generate and sign updater artifacts, create the matching version/platform manifest, and fail release validation when required files are absent. Verify the public key matches the release signing process. Keep updater signing distinct from Windows executable signing. Tauri documents both signed update artifacts and frontend permissions. [Tauri updater documentation](https://v2.tauri.app/plugin/updater/).

**Acceptance:** Install version N on a clean machine, update to N+1, restart, and retain settings/licensing. Invalid signatures must fail safely. If this is deferred, remove the broken automatic-update promise and provide a verified manual upgrade path. **Effort: M.**

### P0-06 — Resolve licensing and commercial-use contradictions

**Observed:** `LICENSE` grants MIT permissions, including modification and sale. `EULA.md` restricts modification and redistribution. `CONTRIBUTING.md` says contributions are MIT. README labels free commercial presenter rights “Personal,” while the EULA permits commercial presentations. Paid tools are present in the same repository; an independently delineated proprietary module is not evident.

**Action:** Decide the actual model with appropriate legal review: supported paid distribution of an open-source product, or a clearly separated open-core product with correctly scoped terms and contributor rights. Make the website, repository, installer, and checkout agree. Do not imply a paywall alone establishes a proprietary licensing boundary or that existing MIT grants can simply be withdrawn.

**Acceptance:** A buyer or contributor can determine permitted commercial use, source rights, device limits, update rights, and refund terms without reconciling conflicting documents. **Effort: M, owner/legal decision.**

### P0-07 — One authoritative feature and pricing matrix

**Observed:** Multi-display switching is advertised as Pro but the hotkey, modal, and Rust tray paths have no equivalent entitlement check. The purchase screen advertises unwatermarked 4K export while README calls snapshot export free. Export resolution follows the canvas/DPI rather than a dedicated 4K output setting. The README's adjustable spotlight is currently a hardcoded radius in the renderer.

**Action:** Decide which features are actually free, paid, experimental, or planned; centralize the definitions and generate UI/documentation from them where practical. Keep basic usability and recovery paths freely available. Remove unverified performance and privacy absolutes.

**Acceptance:** Every advertised paid feature works, each entry point follows the same policy, and no checkout benefit contradicts the download page. **Effort: S/M.**

## 5. Reliability, interaction, and usability backlog

| ID | Priority | Finding or opportunity | Recommended change and acceptance condition |
| --- | --- | --- | --- |
| UX-01 | P1 | Modal input isolation is incomplete in the inspected handlers | `onPointerDown` excludes toolbar/radial/toast/text input but not `#help-modal`; global hotkeys skip inputs/textareas, not all modal states. Route commands through a modal-aware controller. Clicking settings or pressing shortcut keys inside a dialog must not draw, erase, or clear the canvas |
| UX-02 | P1 | Modal/popover interaction during Glass Mode needs native reproduction | Native cursor tracking uses toolbar bounds, not the whole modal. Ensure open dialogs temporarily capture input and restore the previous glass state on close |
| UX-03 | P1 | Keyboard focus and accessibility are underdeveloped | Add dialog semantics, focus management/return, accessible button names, selected-state semantics, and visible focus. Restrict radial Tab capture to the drawing context so settings retain ordinary Tab navigation |
| UX-04 | P1 | Global shortcut customization differs from local customization | Global accelerators are hardcoded; `updateShortcuts` updates only the local map. Either label scope clearly or re-register native bindings after edits |
| UX-05 | P1 | One global shortcut collision can abort later registrations | Registrations share one try/catch. Register independently, report collisions, and retain usable recovery shortcuts |
| UX-06 | P1 | Persistent Pro tool selection can outlive entitlement | Settings restore `currentTool`; deactivation rerenders the toolbar but does not clearly reset tool/effect state. Enforce entitlement at dispatch/startup and deactivate prohibited effects immediately |
| UX-07 | P1 | Pointer ownership needs hardening | Drawing lacks the toolbar's explicit primary-button check and pointer capture. Track the active pointer, handle lost capture/cancel, and prevent right-click badge decrement from also adding a badge |
| UX-08 | P1 | Desktop state transitions have multiple owners | Frontend enter/leave handlers, Rust polling, tray, and shortcuts all influence click-through. Use explicit draw/glass/modal/drag states and serialized native transitions; test rapid switching |
| UX-09 | P1 | No persisted annotation session was found | Add opt-in autosave/recovery with a versioned schema, atomic writes, and “discard session” controls. Restart/crash recovery must preserve a consenting user's work |
| UX-10 | P1 | Display switching needs a defined canvas policy | Choose per-monitor canvases or intentional transfer/scaling. Handle unplug, reconnect, negative coordinates, mixed DPI, portrait displays, and changed monitor ordering |
| UX-11 | P1 | Toolbar placement needs recovery on layout changes | Clamp restored positions after resize/display changes and provide “Reset toolbar position.” Keep controls reachable on small/high-DPI screens |
| UX-12 | P1 | Export success is not the same as clipboard success | Native clipboard errors are swallowed; save cancellation can occur after clipboard modification. Separate Copy and Save, accurately report outcomes, and handle null blobs and async callback failures |
| UX-13 | P1 | License deactivation reports success even when remote release fails | Check HTTP status/body, retain pending-release information, support retry, and explain when a seat remains occupied remotely |
| UX-14 | P1 | Activation can wait indefinitely | Add timeout, cancellation, response-schema checks, useful rate-limit feedback, and duplicate-request protection |
| UX-15 | P2 | First-run discoverability | Add a short guided exercise: draw, interact with the app underneath, recover, clear/undo, and export. Make it replayable and skippable |
| UX-16 | P2 | Editing is mostly create/erase | Add selection, move, resize, duplicate, recolor, and text editing before expanding the shape catalog; all edits must be undoable |
| UX-17 | P2 | Pressure is collected but pen width is constant | Implement optional pressure curves, pen/touch distinction, palm rejection, and coalesced input after device testing; do not advertise pressure sensitivity yet |
| UX-18 | P2 | Presentation controls are hardcoded | Expose spotlight radius/dimness, laser duration, loupe scale/size, and snap timing through validated settings |
| UX-19 | P2 | Radial menu near display edges | Clamp or reposition the menu while preserving pointer-selection geometry; offer customizable slots and consistent Pro indicators |
| UX-20 | P2 | Visual accessibility | Add high-contrast mode, larger controls, reduced-motion behavior, and colorblind-safe palettes; test badge/text contrast for all swatches |
| UX-21 | P2 | Teaching workflows | Add multiline text, numbered-callout editing, page/session switching, and optional PDF/SVG export based on user demand |
| UX-22 | P2 | Presentation setup friction | Offer named presets for teaching, demos, and recording; optional start-at-login; explicit presentation-safe notification/update behavior |

A specific renderer detail worth fixing: `renderHighlighter` sets a widened scratch line width, then calls `renderPen`, which resets it to `stroke.width`. Decide the intended width and add a pixel-level regression test. Also avoid `stroke.alpha || 0.38` when zero is a valid alpha value; use explicit/default-value handling.

## 6. Architecture, security, and maintainability

### 6.1 Reduce change risk without a wholesale rewrite

`src/main.ts` is approximately 1,700 lines and mixes pointer gestures, settings markup, updates, licensing, export, diagnostics, and native integration. Split it incrementally into an application controller, command dispatcher, input controller, settings/dialog views, export service, and native adapter. Keep pure recognition/history code separate from UI and I/O.

Use one typed feature registry for tool metadata, defaults, entitlement, shortcuts, and labels. Currently those concepts are repeated across `types.ts`, `main.ts`, `toolbar.ts`, `radialMenu.ts`, and licensing configuration. Centralize app version information rather than repeating version strings in UI and diagnostics.

Add explicit disposal for window listeners, timers, animation loops, and Tauri event subscriptions. Existing tests create application instances repeatedly; missing teardown can cause cross-test contamination and future hot-reload problems. Add a small service interface so tests inject licensing/native/diagnostic dependencies instead of depending on global singletons.

### 6.2 Validate state at boundaries

Validate local settings before use: allowed tool/backdrop/orientation values, finite coordinates, width ranges, colors, and shortcut formats. Add schema versions and migrations. Invalid settings should reset only the affected fields, not prevent startup.

The history strategy uses shallow array snapshots and relies on immutable committed stroke objects. Make that contract explicit with readonly types and controlled updates; `getStrokes()` currently exposes the internal array. Add tests that future object editing cannot mutate earlier undo states. Consider command/delta history only if measurements show the current bounded snapshots are insufficient.

### 6.3 Narrow trust and native permissions

- Restrict capabilities to the intended window instead of `windows: ["main", "*"]`; remove unused permissions/plugins after tracing actual use.
- Replace interpolated untrusted values in `innerHTML` with DOM text/property assignment or context-appropriate escaping. License state, device names, shortcut values, display names, and update metadata deserve explicit boundaries. This is a hardening finding, not a demonstrated remote exploit.
- The native snapshot command accepts arbitrary absolute image paths subject to string checks. Bind writes to a user-approved destination, use appropriate path normalization/authorization, bound payload sizes, validate encoding/extension agreement, and use atomic writes where practical. A custom native command needs its own authorization; plugin filesystem scopes do not automatically solve it.
- Distinguish local diagnostics from remote analytics. `optIn` defaults true; `trackEvent` honors it, while ordinary/error logging still persists. No remote telemetry upload implementation was found. Label these behaviors accurately.
- Sanitize diagnostic strings and stacks before export; give users a preview. Current generic error/details collection does not establish the EULA's anonymization guarantee. Do not collect canvas text, screenshots, full license keys, or customer email as analytics.
- Document outbound connections separately: activation and scheduled update checking are different from local drawing. Avoid saying the whole product is completely offline.
- Add dependency/security scanning, a private vulnerability-reporting route, and a third-party notice inventory. Do not assert current dependencies are vulnerable without an actual audit.

### 6.4 Performance work should start with measurements

Keep the dual-canvas architecture and sleeping animation loop. Measure startup, draw latency, frame time, idle CPU, working set, and long-session memory on actual supported hardware. Include 1080p and 4K, multiple DPI values, hundreds/thousands of strokes, sustained laser drawing, and screen-sharing load.

Investigate full-screen clears/compositing per active frame, highlighter scratch-canvas work, high-frequency localStorage logging, and repeated full toolbar DOM replacement. The native cursor thread wakes every 25 ms even when the frontend animation loop sleeps; measure and reduce hidden/idle activity where possible. Avoid duplicating PNG encoding (`toDataURL` plus `toBlob`) and large byte-array copies across IPC if export profiles show a bottleneck.

A 3840 × 2160 RGBA buffer is about 31.6 MiB; three such buffers alone are about 95 MiB before other renderer allocations. This is an illustrative calculation, not measured application RAM. Use actual backing-buffer dimensions, not CSS dimensions, when budgeting memory.

Recover canvas state after context restoration instead of only logging that it occurred. Handle null context creation with a user-visible recovery path rather than relying exclusively on non-null assertions.

## 7. Testing and release engineering

The files named `e2e.test.ts` and `integration.test.ts` are useful DOM/application integration tests. They mock Canvas and Tauri APIs and run in happy-dom; they are not packaged Windows end-to-end tests. Passing them cannot prove desktop capture, compositing, permissions, focus, or updater behavior.

### Required additional coverage

| Layer | Coverage to add |
| --- | --- |
| Pure/unit | Settings migration/validation, immutable history, shortcut conflicts/reserved keys, edge geometry, export composition rules |
| License contracts | Realistic HTTP fixtures: wrong product, invalid/expired/disabled license, malformed JSON, timeout, rate limit, deactivation failure, offline grace |
| UI regression | Modal isolation, focus navigation, right-click behavior, deactivation during active Pro mode, restored settings, display-switch control policy |
| Rendering | Pixel/visual assertions for opacity, highlighter width, loupe source, DPI export alignment, text bounds, and glow; method-call mocks alone are insufficient |
| Native | Rust command validation, tray recovery, registered shortcut collisions, click-through transitions, capture behavior, display topology changes |
| Packaged app | Clean install, upgrade, uninstall, portable launch, settings retention, clipboard/save permissions, and version N to N+1 updater test |

### Native acceptance matrix

Test on the Windows versions/architectures you intend to support; publish only the tested matrix. Include standard-user and admin installs; clean WebView2 setup; 100/125/150/200% scaling; single/dual/triple monitors; portrait/negative-position layouts; mouse/pen/touch; sleep/resume; remote desktop; offline/proxy/firewall conditions; and long running sessions.

For Teams, Zoom, Meet, OBS, and PowerPoint, verify **what the audience sees**, separately for full-display sharing, single-window sharing, and recording. Do not assume an overlay visible locally is included remotely. Establish and document a reliable recommended sharing workflow.

### Pipeline improvements

- Add native compile/check coverage to PR CI; currently CI runs frontend tests/build only.
- Pin/document compatible Node and Rust toolchains. Contribution guidance says Node 18 and Rust 1.80+, while installed Vite declares Node `^20.19.0 || >=22.12.0`, and Cargo uses edition 2024. Verify the minimum supported versions against the actual dependency graph.
- Use clean locked installs in CI and verify the lockfile stays synchronized. Add formatting/lint checks and Rust checks where meaningful.
- Make missing installer/update artifacts a release failure, not a warning.
- Validate version agreement among package metadata, Cargo, Tauri config, tag, UI, and update manifest.
- Consider draft releases promoted after native smoke tests; current tagged workflow publishes non-draft releases automatically.
- Add a release checklist, rollback/manual-recovery instructions, checksums, signing verification, and artifact provenance.
- Replace machine-specific paths in `build-desktop.bat` and `install-build-tools.bat` with script-relative paths and discovery. Setup scripts should check command exit codes and avoid reporting success after failed installs.
- Verify the renamed executable genuinely supports the promised portable scenario, including WebView2/runtime availability and where settings are written. A renamed executable does not establish self-contained portability.
- Evaluate Windows code signing as a trust/distribution requirement. Neither antivirus submission nor package-manager listing guarantees absence of SmartScreen prompts; updater signatures are a separate mechanism. Remove blanket “virus-free” guarantees and instructions that normalize bypassing every security warning.

## 8. Documentation and presentation corrections

1. Fix README's `docs/assets/hero-showcase.jpg` reference: the tracked asset is `hero-showcase.png`.
2. Replace “zero latency,” unmeasured 144 Hz assurances, “100% virus-free,” and unsupported privacy absolutes with specific verified behavior.
3. Correct desktop capture, magnification, redaction, pressure support, adjustable spotlight, and resolution claims.
4. Align snap timing: current timer is 550 ms; the naming brief still mentions 280 ms.
5. Align radial-menu copy with its actual eight entries; it currently contains step and eraser rather than the advertised blur/spotlight arrangement.
6. Do not imply freehand arrow recognition: the recognizer returns line/rectangle/circle; arrow-tool preservation is a separate path.
7. Update the bug tracker: display switching now exists, and a tracked capture blocker is incompatible with an unqualified “Production Certified” heading.
8. Replace unsupported competitor criticism with dated, reproducible comparisons. Avoid statements that a competitor is slow or unreliable without evidence.
9. Verify the actual Winget package identifier/listing before publishing `winget install Inkova`; this review did not verify its availability.
10. Label Windows as the currently targeted release platform. macOS/Linux capability declarations do not demonstrate platform parity; native hover tracking is Windows-specific.
11. Explain free/paid benefits, allowed business use, device transfer, internet requirements, update rights, and “lifetime” in plain terms.
12. Add a maintained changelog, known limitations, support contact, privacy notice, refund/cancellation terms, and deployment instructions backed by tested behavior.
13. Keep the UI mockup clearly labeled as a design exploration and remove unused template assets when no longer needed.
14. Replace “SaaS” branding if selling an offline-first desktop license without an actual subscription service.

## 9. What is needed to sell the product

### 9.1 Choose an initial buyer and promise

Recommended initial segment: **software trainers, technical educators, and sales engineers who repeatedly demonstrate Windows applications**. They have recurring presentation tasks and a reason to value reliable mode switching and clear visual explanations. This is a positioning hypothesis, not validated market demand.

Suggested positioning: **“Explain anything on your Windows screen with smooth ink, quick highlighting, and easy switching between drawing and clicking.”**

Lead with an outcome and demonstrate it in a real workflow. Keep desktop zoom/redaction/capture out of the headline until their acceptance tests pass. Do not try to win simultaneously as a full whiteboard, screen recorder, design editor, and meeting platform.

### 9.2 Competitive reality

Microsoft describes ZoomIt as a zoom, annotation, recording, and screenshot tool with customizable hotkeys and pen/touch support. The brief's characterization of rigid shortcuts is not a sound differentiator. [Microsoft ZoomIt](https://learn.microsoft.com/en-us/sysinternals/downloads/zoomit).

Epic Pen already markets free and Pro plans, a trial, Ghost Mode, and team licensing/deployment. Its fetched pricing page does not expose reliable numeric prices in the text, so the old dollar comparison should not be reused. [Epic Pen pricing and plans](https://epicpen.com/pricing).

Inkova should compete on a verified combination of fast explanation workflows, useful recovery, clean presentation controls, and dependable screen-sharing behavior. “Modern-looking toolbar” can attract attention but is easy to copy. Test competitor tasks side by side: first useful annotation, switching back to clicking, recovering accidental clear, preparing a second monitor, and saving a usable explanation.

### 9.3 Define an honest package

| Package | Suggested role | Requirements |
| --- | --- | --- |
| Free | Habit formation and proof of reliability | Core drawing, erase/undo, clear recovery, accessible controls, and accurate export behavior |
| Pro | Faster recurring presentation workflows | Validated presentation effects, presets, richer editing/session features; benefits must be usable and demonstrable |
| Team, later | Procurement and deployment | Seat administration, transfers, invoices, deployment/update policies, support, and documented privacy |

Retain the existing **$29 one-time** offer only as a pricing hypothesis until willingness-to-pay and support economics are tested. Define whether “lifetime” means continued use of the purchased version or all future major upgrades and support. Honor any existing promises. Do not promise indefinite obligations merely to increase launch conversion.

A time-limited, clearly explained Pro evaluation can replace permanent demo keys. Decide how offline trials behave without punishing legitimate users. Keep ordinary drawing functional after the trial. Team pricing should follow a validated procurement need, not be added only because the EULA mentions enterprise deployment.

### 9.4 Complete the purchase and ownership journey

Before public paid launch, verify this sequence with a clean user profile:

1. Find a trustworthy landing page and watch a short real-product demo.
2. Download the correct signed/tested installer with stated requirements.
3. Launch and make a useful annotation within a short guided session.
4. Understand Free versus Pro without misleading prompts.
5. Buy using a working provider checkout and receive receipt/license instructions.
6. Activate with recoverable errors and clear device-limit feedback.
7. Use the product during an actual shared presentation.
8. Recover a lost key, transfer a seat, obtain support, and request a refund when applicable.
9. Upgrade safely without losing settings or legitimate access.

No backend for customer accounts, webhook processing, or a license portal is present in this repository. These may be provider-managed or external; inventory them before treating them as missing infrastructure that must be built from scratch.

### 9.5 Landing page and sales assets

- One outcome-focused headline and a short annotated software-demo video.
- A prominent Windows download button, requirements, current version, and a clear paid-upgrade option.
- Real screenshots and recordings of the current build, with no mockup presented as shipped behavior.
- A precise comparison table, commercial-use terms, device policy, and update policy.
- Privacy/network behavior, supported sharing modes, and known limitations.
- A real support address, refund process, release history, and installation troubleshooting.
- Testimonials/case studies only from actual users with permission; no invented customer counts or endorsements.
- A concise explanation of why a buyer would choose Inkova over a free tool.

### 9.6 Validate demand before scaling acquisition

Recruit approximately 10–15 design partners across two or three candidate roles. Observe their own presentation workflows. Ask what they use today, what repeatedly goes wrong, which feature made them return, and whether they would purchase at the actual offered price. Record time-to-first-success, repeated usage, install failures, and support burden.

Run a small paid pilot only after the P0 gates are closed or the launch scope is narrowed honestly. Seek demonstrated repeat use and actual purchases rather than relying solely on praise or survey intent. Avoid spending substantially on ads until installation and activation work reliably.

Potential channels to test: task-specific tutorial videos, technical teaching communities, educator/course-creator partnerships, software-demo communities, and search pages for specific workflows. Publish comparative content only after hands-on evidence. Review community promotion rules; no outreach or posting is authorized by this review.

### 9.7 Measurement and economics

Use privacy-conscious, explicitly described measurement. Existing diagnostics are local and do not constitute a remote conversion funnel. Collect business events separately from drawn content, and avoid identifiers unless needed for purchase/support operations.

Track visitor → download → first launch → first successful annotation → repeat session → trial/checkout → paid activation. Define each denominator and cohort window. Track activation failures, refunds, recurring support categories, time spent per ticket, and retained usage after 7/30 days.

Evaluate contribution per purchase as revenue minus applicable transaction/provider charges, refunds, variable infrastructure, and expected support cost. Customer-acquisition spending must fit the remaining margin, especially with a one-time license. Use actual provider terms and observed support time; this report does not assume a fee rate or a profitable conversion benchmark.

## 10. Suggested delivery roadmap

This is dependency order, not a guaranteed calendar. Parallel staffing is not assumed.

| Phase | Main outcome | Exit condition |
| --- | --- | --- |
| A — Product truth | Resolve feature promises, source/binary terms, commerce continuity, and pricing definitions | One approved feature matrix and viable purchase/entitlement design |
| B — Paid-release correctness | Repair redaction, licensing, update path, modal/input safety; implement capture or narrow scope | P0 items closed or explicitly excluded from sales claims |
| C — Native reliability | Clean-machine install/upgrade, DPI/display/sharing tests, crash recovery, diagnostics hygiene | Recorded pass results for the supported environment matrix |
| D — Controlled pilot | Real users complete repeated presentation workflows and purchases | Repeat usage, successful activation, understood support costs, and actionable feedback |
| E — Public launch | Verified landing page, distribution, support, refund and recovery operations | No open issue that invalidates a paid promise |
| F — Differentiation | Editing, presets, sessions, configurable presentation tools | Improvements selected from observed retention/payment drivers |
| G — Expansion | Teams and additional platforms | Demand and maintenance capacity justify deployment/admin/platform work |

Suggested first ten implementation tickets:

1. Correct and centralize the shipped feature/entitlement matrix.
2. Remove release demo bypasses and design provider-independent entitlements.
3. Replace translucent privacy masking with opaque redaction and accurate copy.
4. Decide capture scope; implement desktop capture or rename/remove affected features.
5. Make updater permissions/artifacts/manifest work end to end, or ship an honest manual-update path.
6. Fix modal input isolation and Glass Mode modal capture.
7. Normalize active tools/effects on startup and entitlement changes.
8. Add native acceptance testing and a clean-machine release gate.
9. Complete purchase, transfer, refund, and support recovery flows.
10. Reconcile public/legal/developer documentation and build prerequisites.

## 11. Final launch checklist

- [ ] Every public claim maps to shipped behavior and an acceptance result.
- [ ] Desktop zoom/export limitations are fixed or explicitly scoped out.
- [ ] Redaction is opaque and verified in supported capture/share modes.
- [ ] Production licensing has no permanent demo bypass.
- [ ] Product identity, license lifecycle, offline behavior, and device limits are tested.
- [ ] Commerce-provider continuity and existing-customer migration are addressed.
- [ ] Real purchase/receipt/activation/transfer/refund paths work.
- [ ] Free/Pro/commercial-use/source terms agree everywhere.
- [ ] Installer identity, runtime prerequisites, portable claims, and package-manager instructions are verified.
- [ ] Updates are verified from a previous installed version, or a documented manual path is provided.
- [ ] Modal, shortcut, tray, click-through, and emergency recovery work in the native app.
- [ ] Supported DPI, monitor, sleep/resume, and screen-sharing scenarios pass.
- [ ] Test/build gates include native behavior, not just mocked browser workflows.
- [ ] Diagnostics labels and privacy statements match actual storage/transmission behavior.
- [ ] Support, refunds, known limitations, and release notes are ready.
- [ ] Pilot users demonstrate repeat value and a credible willingness to pay.

## 12. Work intentionally deferred

Do not prioritize AI-generated annotations, cloud collaboration, a built-in video editor, a plugin marketplace, mobile clients, or simultaneous macOS/Linux expansion before the paid Windows workflow is dependable. These can add account infrastructure, privacy obligations, support load, and platform complexity without resolving the current buyer-facing gaps.

The project should preserve its existing drawing and recovery strengths, make its claims accurate, and prove a complete presentation-and-purchase workflow. That is the most direct route from an attractive prototype to a product people can confidently recommend and buy.

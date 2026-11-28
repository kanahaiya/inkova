# Bug iteration 1

Branch: `codex/bug-iteration-1` (Git does not allow spaces in branch names).
Requested commit message: `after all this`.

## Fixed in this iteration

- Settings and license dialogs no longer permit drawing behind them.
- Dialog opening temporarily disables click-through; closing restores the previous Glass Mode state.
- Escape closes a dialog without then overwriting its restored mode.
- Dialogs have accessible semantics, keyboard focus entry/return, Tab wrapping, and focus preservation during rerenders.
- Typing/content editing and IME composition no longer invoke drawing shortcuts.
- Toolbar buttons retain keyboard activation/navigation without disabling ordinary tool shortcuts.
- Right mouse button no longer starts drawing or stamps a badge before the context action.
- Global shortcut registration continues after an individual shortcut collision.
- Shift+letter bindings work; Ctrl+Shift+Z supports the documented redo alias.
- Shortcut rebinding cannot override reserved recovery/navigation keys.
- Redaction uses an opaque fill, replacing the translucent mask. This is an overlay mask, not desktop pixel blur; window-only sharing can omit the overlay.
- Highlighter width is no longer overwritten by pen rendering; explicit zero alpha is preserved.
- Canvas context restoration triggers resize/redraw to recover committed ink.
- Saved settings are validated, widths bounded, malformed shortcuts discarded, and restored toolbar positions clamped to the viewport.
- Dynamic diagnostic messages/details, update status, license/device names, display names, and shortcut labels are escaped before HTML rendering.
- Local logging controls now describe local storage accurately rather than implying anonymous remote telemetry.
- Production demo-license bypasses and demo-key promotion were removed. Tests use provider-response fixtures.
- Activation rejects missing instance information, inactive/disabled responses, and expired entitlements; requests have a 15-second timeout.
- Expired or malformed cached entitlements do not unlock tools. Startup normalizes a restored locked tool to pen, and drawing checks entitlement again.
- Failed remote deactivation preserves license/instance details for retry. Successful deactivation returns to pen and disables Pro effects.
- Device naming tolerates unavailable localStorage and uses a UUID for new names.
- Snapshot export handles asynchronous PNG-encoding failures, prevents concurrent export dialogs, distinguishes clipboard/save outcomes, and stops claiming success after native-save errors.
- Export encodes PNG only once, reuses native image bytes, and revokes browser object URLs after download initiation.
- Visible keyboard focus and reduced-motion CSS were added without changing the drawing layout.
- README hero-image link now points to the tracked PNG.
- Windows build helpers use portable paths and detect failed setup commands.
- CI/release Node versions match the documented Node 24 environment; PR CI now includes a native `cargo check --locked` step.

## Verification

- `npm test`: **76 tests passed across 10 files** (previously 57 across 9).
- `npm run build`: passed TypeScript checking and production bundling.
- `git diff --check`: passed.
- Existing drawing/tool/history tests continue to pass. Added regression coverage for the corrected behavior rather than relying only on old tests.
- Main production JS chunk: approximately **112.1 kB**, versus approximately **107.7 kB** before this iteration (uncompressed). No runtime dependencies were added and no animation/polling loop was introduced.
- These figures do not establish unchanged native rendering latency, memory, CPU, or battery consumption. Those require measurement on supported machines.
- Browser preview verification was attempted but the computer-use browser could not reach the local Vite server (`ERR_CONNECTION_TIMED_OUT`). Visual layout verification is outstanding.
- Cargo was not available on the current shell PATH or at the checked default user Cargo location. Native compilation, installer, real clipboard, click-through, global shortcuts, multi-monitor, screen-sharing, and updater acceptance were not executed here. The added CI native check has not yet run remotely.
- No purchase, refund, real license activation, release publication, or push was performed.

## Remaining work and why it is separate

This iteration fixes a bounded set of identifiable bugs; it does not claim that every item in `chatgpt_feature.md` is implemented or that every platform interaction is certified.

1. **Desktop capture/loupe:** still samples annotations rather than the underlying desktop. Requires a native capture service, coordinate mapping, overlay exclusion, and hardware acceptance testing.
2. **Payment migration and product identity:** require the actual merchant/product configuration and provider decision. Current local license cache is still editable and unsigned; schema/expiry checks are not anti-tamper protection. Store/product/variant identity verification, secure entitlement storage, revocation, and offline grace remain open.
3. **Updater delivery:** permissions, signed artifacts, manifest generation, and a verified signing/release setup must be completed together. Merely enabling a UI permission would not make updates work. Existing updater configuration remains unchanged in this iteration.
4. **Commercial terms and feature tiers:** require an owner decision. Multi-monitor remains available through its existing routes; this iteration does not introduce a new paywall or change MIT/EULA terms.
5. **Pointer capture, modal/popover/native transition races, display topology, and pressure input:** require native reproduction and device testing before wider changes. The primary-button and modal-isolation fixes do not establish complete multi-pointer support.
6. **Autosave, object editing, session pages, and additional platforms:** are new features, not safe substitutions for bug fixes.
7. **Listener lifecycle/teardown, native file-write authorization, release signing, privacy/legal review, and full performance benchmarking:** remain follow-up engineering work.

## Native smoke test before distribution

On a test installation: draw each tool; undo/redo/clear; open settings while in Glass Mode; Tab through controls; close with Escape; type and commit/cancel text; right-click badges; copy/save/cancel exports; activate/deactivate with controlled provider credentials; test offline errors; recover via tray/global shortcut; move between mixed-DPI monitors; verify the audience's shared/recorded output; then test sleep/resume and a long drawing session. Run the native CI check and inspect its result before merging.

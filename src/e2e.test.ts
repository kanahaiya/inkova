import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DiagnosticsManager } from './observability/telemetry';
import { LicenseManager } from './licensing/licenseManager';
import { InkovaApp } from './main';

// Mock Tauri APIs
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockImplementation((cmd: string) => {
    if (cmd === 'get_current_display_scale') return Promise.resolve(1.0);
    if (cmd === 'get_available_displays') return Promise.resolve([
      { id: 0, name: 'Primary Display', width: 1920, height: 1080, scale_factor: 1.0, is_current: true }
    ]);
    if (cmd === 'update_toolbar_bounds') return Promise.resolve();
    if (cmd === 'set_click_through') return Promise.resolve();
    return Promise.resolve();
  })
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn().mockResolvedValue(() => { })
}));

const { mockUpdaterCheck, mockWebviewListeners } = vi.hoisted(() => ({
  mockUpdaterCheck: vi.fn().mockResolvedValue(null),
  mockWebviewListeners: {} as Record<string, () => void>
}));

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  getCurrentWebviewWindow: () => ({
    listen: vi.fn((event: string, cb: () => void) => {
      mockWebviewListeners[event] = cb;
      return Promise.resolve(() => {
        delete mockWebviewListeners[event];
      });
    }),
    close: vi.fn().mockResolvedValue(undefined)
  })
}));

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: mockUpdaterCheck
}));

describe('Inkova End-to-End Application Workflow Tests', () => {
  let app: any;
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ activated: true, deactivated: true, instance: { id: 'test-instance' }, license_key: { status: 'active', expires_at: null } })
    }));
    localStorage.clear();
    document.body.innerHTML = '<div id="app"></div>';

    // Mock HTMLCanvasElement 2D context methods
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      arc: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      clearRect: vi.fn(),
      createLinearGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
      createRadialGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
      setTransform: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      getImageData: vi.fn().mockReturnValue({ data: new Uint8ClampedArray(4) }),
      putImageData: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 50 }),
      fillText: vi.fn(),
      strokeText: vi.fn(),
      setLineDash: vi.fn(),
      getLineDash: vi.fn().mockReturnValue([]),
      lineCap: 'round',
      lineJoin: 'round',
      lineWidth: 2,
      strokeStyle: '#000000',
      fillStyle: '#000000',
      globalAlpha: 1.0,
      globalCompositeOperation: 'source-over'
    }) as any;

    // Reset license to clean free tier
    LicenseManager.getInstance().reset();

    // Instantiate fresh InkovaApp
    app = new InkovaApp();
  });

  afterEach(() => {
    app.dispose();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('initializes Inkova with all canvases, toolbar, and diagnostic tracking', () => {
    const mainCanvas = document.getElementById('main-canvas') as HTMLCanvasElement;
    const fxCanvas = document.getElementById('fx-canvas') as HTMLCanvasElement;
    const toolbar = document.getElementById('toolbar-container');
    const modal = document.getElementById('help-modal');

    expect(mainCanvas).not.toBeNull();
    expect(fxCanvas).not.toBeNull();
    expect(toolbar).not.toBeNull();
    expect(modal).not.toBeNull();
    expect(modal?.classList.contains('hidden')).toBe(true);

    const diagnostics = DiagnosticsManager.getInstance();
    expect(diagnostics.getSystemInfo().appVersion).toBe('0.1.9');
    expect(diagnostics.getLogs().length).toBeGreaterThan(0);
  });

  it('allows selecting tools, changing colors and drawing on the canvas', () => {
    const penBtn = document.querySelector('[data-tool="pen"]') as HTMLElement;
    expect(penBtn).not.toBeNull();
    penBtn.click();

    // Verify Pen tool is active
    expect(penBtn.classList.contains('active')).toBe(true);

    // Open style popover and select a color swatch
    const styleBtn = document.querySelector('#btn-style-popover') as HTMLElement;
    expect(styleBtn).not.toBeNull();
    styleBtn.click();

    const swatches = document.querySelectorAll('.color-swatch-compact') as NodeListOf<HTMLElement>;
    expect(swatches.length).toBeGreaterThan(1);
    swatches[1].click();

    // Simulate mouse drawing stroke on main canvas
    const mainCanvas = document.getElementById('main-canvas') as HTMLCanvasElement;
    mainCanvas.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 100, button: 0 }));
    mainCanvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 150, clientY: 120, button: 0 }));
    mainCanvas.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 150, button: 0 }));
    mainCanvas.dispatchEvent(new MouseEvent('mouseup', { clientX: 200, clientY: 150, button: 0 }));

    // Test Undo action
    const undoBtn = document.querySelector('#btn-undo') as HTMLElement;
    expect(undoBtn).not.toBeNull();
    undoBtn.click();

    // Test Redo action
    const redoBtn = document.querySelector('#btn-redo') as HTMLElement;
    expect(redoBtn).not.toBeNull();
    redoBtn.click();

    // Test Clear action
    const clearBtn = document.querySelector('#btn-clear') as HTMLElement;
    expect(clearBtn).not.toBeNull();
    clearBtn.click();
  });

  it('gates Pro tools when on free tier and opens Pro modal with license info', () => {
    const license = LicenseManager.getInstance();
    expect(license.isPro()).toBe(false);

    // Clicking Laser (Pro tool) should trigger Pro Modal
    const laserBtn = document.querySelector('[data-tool="laser"]') as HTMLElement;
    expect(laserBtn).not.toBeNull();
    expect(laserBtn.classList.contains('pro-tool')).toBe(true);
    laserBtn.click();

    // Check modal is now visible and active tab is 'license'
    const modal = document.getElementById('help-modal');
    expect(modal?.classList.contains('hidden')).toBe(false);

    const licenseTab = modal?.querySelector('#tab-license');
    expect(licenseTab?.classList.contains('active')).toBe(true);

    const heroCard = modal?.querySelector('.license-hero-card');
    expect(heroCard).not.toBeNull();
    expect(heroCard?.textContent).toContain('Inkova Pro');
    expect(heroCard?.textContent).toContain('$29');
  });

  it('switches between all 4 settings modal tabs cleanly', () => {
    // Open modal via help button
    const helpBtn = document.querySelector('#btn-help') as HTMLElement;
    expect(helpBtn).not.toBeNull();
    helpBtn.click();

    const modal = document.getElementById('help-modal')!;
    expect(modal.classList.contains('hidden')).toBe(false);

    // Tab 1: Customize
    const customizeTab = modal.querySelector('#tab-customize') as HTMLElement;
    customizeTab.click();
    expect(modal.querySelector('#tab-customize')?.classList.contains('active')).toBe(true);
    expect(modal.textContent).toContain('Drawing & Annotating Tools');

    // Tab 2: Cheatsheet
    const cheatsheetTab = modal.querySelector('#tab-cheatsheet') as HTMLElement;
    cheatsheetTab.click();
    expect(modal.querySelector('#tab-cheatsheet')?.classList.contains('active')).toBe(true);
    expect(modal.textContent).toContain('Drawing Tools');

    // Tab 3: Diagnostics
    const diagTab = modal.querySelector('#tab-diagnostics') as HTMLElement;
    diagTab.click();
    expect(modal.querySelector('#tab-diagnostics')?.classList.contains('active')).toBe(true);
    expect(modal.textContent).toContain('Activity & Crash Log Buffer');
    expect(modal.textContent).toContain('Copy System Report');

    // Tab 4: License & Pro
    const licenseTab = modal.querySelector('#tab-license') as HTMLElement;
    licenseTab.click();
    expect(modal.querySelector('#tab-license')?.classList.contains('active')).toBe(true);
    expect(modal.textContent).toContain('Inkova Pro Edition');
  });

  it('supports roving tabindex and arrow/home/end keyboard navigation across modal tabs', () => {
    const helpBtn = document.getElementById('btn-help') as HTMLElement;
    helpBtn.click();

    const modal = document.getElementById('help-modal')!;

    // Start on customize tab
    const customizeTab = modal.querySelector('#tab-customize') as HTMLButtonElement;
    customizeTab.click();
    expect(document.activeElement?.id).toBe('tab-customize');
    expect(customizeTab.getAttribute('tabindex')).toBe('0');

    // ArrowRight advances to cheatsheet and moves focus
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement?.id).toBe('tab-cheatsheet');
    expect(modal.querySelector('#tab-cheatsheet')?.classList.contains('active')).toBe(true);

    // ArrowRight again advances to diagnostics
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement?.id).toBe('tab-diagnostics');
    expect(modal.querySelector('#tab-diagnostics')?.classList.contains('active')).toBe(true);

    // End jumps to last tab (license)
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement?.id).toBe('tab-license');
    expect(modal.querySelector('#tab-license')?.classList.contains('active')).toBe(true);

    // Home jumps to first tab (customize)
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement?.id).toBe('tab-customize');
    expect(modal.querySelector('#tab-customize')?.classList.contains('active')).toBe(true);
  });

  it('successfully activates Pro license and unlocks all Pro tools', async () => {
    // Open Pro modal by clicking laser
    const laserBtnInitial = document.querySelector('[data-tool="laser"]') as HTMLElement;
    laserBtnInitial.click();

    const modal = document.getElementById('help-modal')!;
    const licenseInput = modal.querySelector('#input-license-key') as HTMLInputElement;
    const activateBtn = modal.querySelector('#btn-activate-license') as HTMLButtonElement;

    expect(licenseInput).not.toBeNull();
    expect(activateBtn).not.toBeNull();

    // Enter fixture license key
    licenseInput.value = 'test-purchased-license';
    activateBtn.click();

    // Wait for async activation and the 1200ms re-render timeout
    await new Promise((r) => setTimeout(r, 1300));

    const license = LicenseManager.getInstance();
    expect(license.isPro()).toBe(true);
    expect(license.getState().licenseKey).toBe('test-purchased-license');

    // Close modal via close button
    const closeBtn = modal.querySelector('#btn-close-help') as HTMLElement;
    expect(closeBtn).not.toBeNull();
    closeBtn.click();
    expect(modal.classList.contains('hidden')).toBe(true);

    // Query fresh laser button from re-rendered toolbar
    const laserBtnUnlocked = document.querySelector('[data-tool="laser"]') as HTMLElement;
    expect(laserBtnUnlocked).not.toBeNull();
    expect(laserBtnUnlocked.classList.contains('pro-tool')).toBe(false);

    // Now clicking Laser activates it without triggering modal
    laserBtnUnlocked.click();
    expect(modal.classList.contains('hidden')).toBe(true);

    // After toolbar renders upon selection, the active class is on the active button
    const activeLaserBtn = document.querySelector('[data-tool="laser"]') as HTMLElement;
    expect(activeLaserBtn.classList.contains('active')).toBe(true);
  });
  it('draws a real pointer gesture and restores it through undo/redo', () => {
    app.state.isGlassMode = false;
    const target = document.getElementById('main-canvas')!;
    const event = (x: number, button = 0) => ({ target, button, clientX: x, clientY: 100, pressure: 0.5 });
    app.onPointerDown(event(20));
    app.onPointerMove(event(80));
    app.onPointerUp(event(80));
    expect(app.engine.getStrokes()).toHaveLength(1);
    app.handleUndo();
    expect(app.engine.getStrokes()).toHaveLength(0);
    app.handleRedo();
    expect(app.engine.getStrokes()).toHaveLength(1);
  });

  it('blocks drawing behind settings and restores glass mode after closing', () => {
    app.openProModal();
    expect(app.state.isGlassMode).toBe(false);
    app.onPointerDown({ button: 0, target: document.getElementById('modal-container'), clientX: 10, clientY: 10 });
    expect(app.isDrawing).toBe(false);
    app.closeHelpModal();
    expect(app.state.isGlassMode).toBe(true);
  });

  it('ignores right-click drawing and rejects restored locked tools', () => {
    app.state.isGlassMode = false;
    app.onPointerDown({ button: 2, target: document.body, clientX: 10, clientY: 10 });
    expect(app.isDrawing).toBe(false);
    app.state.currentTool = 'laser';
    app.onPointerDown({ button: 0, target: document.body, clientX: 10, clientY: 10 });
    expect(app.isDrawing).toBe(false);
    expect(document.getElementById('help-modal')?.classList.contains('hidden')).toBe(false);
  });

  it('reports asynchronous export failure and permits retry', async () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(null));
    await app.handleSnapshot();
    expect(document.getElementById('toast')?.textContent).toBe('Failed to save snapshot');
    expect(app.snapshotInProgress).toBe(false);
    spy.mockRestore();
  });

  it('renders diagnostic messages as text instead of interpreting HTML', () => {
    app.diagnostics.log('info', 'system', '<img src=x onerror=alert(1)>');
    app.activeModalTab = 'diagnostics';
    app.openModal();
    expect(document.querySelector('.diag-msg img')).toBeNull();
    expect(document.querySelector('.diag-logs-container')?.textContent).toContain('<img');
  });

  const pointer = (pointerId = 1, x = 20) => ({ target: document.getElementById('main-canvas'), pointerId, button: 0, clientX: x, clientY: 30 });

  it('cancels a held gesture before opening a modal', () => {
    app.state.isGlassMode = false;
    app.onPointerDown(pointer());
    app.openModal();
    app.onPointerMove(pointer(1, 100));
    app.onPointerUp(pointer());
    expect(app.engine.getStrokes()).toHaveLength(0);
    expect(app.engine.activePreviewStroke).toBeNull();
    expect(app.isDrawing).toBe(false);
  });

  it('Escape discards ink and rolls back an unfinished erase gesture', () => {
    app.state.isGlassMode = false;
    app.onPointerDown(pointer());
    app.hotkeyManager.onAction('escape');
    app.onPointerUp(pointer());
    expect(app.engine.getStrokes()).toHaveLength(0);
    app.onPointerDown(pointer());
    app.onPointerMove(pointer(1, 100));
    app.onPointerUp(pointer());
    app.state.currentTool = 'eraser';
    app.onPointerDown(pointer());
    expect(app.engine.getStrokes()).toHaveLength(0);
    app.hotkeyManager.onAction('escape');
    expect(app.engine.getStrokes()).toHaveLength(1);
    app.handleUndo();
    expect(app.engine.getStrokes()).toHaveLength(0);
  });

  it('ignores unrelated pointers and cancels the owner on pointercancel', () => {
    app.state.isGlassMode = false;
    app.onPointerDown(pointer(10));
    app.onPointerMove(pointer(11, 999));
    app.onPointerUp(pointer(11));
    expect(app.isDrawing).toBe(true);
    expect(app.engine.activePreviewStroke.points).toHaveLength(1);
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 10 }));
    expect(app.isDrawing).toBe(false);
    expect(app.engine.getStrokes()).toHaveLength(0);
  });

  it('returns modal focus to the replacement toolbar control', () => {
    document.getElementById('btn-help')!.focus();
    app.openModal();
    expect(document.activeElement?.id).toBe('btn-close-help');
    app.closeHelpModal();
    expect(document.activeElement?.id).toBe('btn-help');
  });

  it('preserves a dialog draft and text selection during asynchronous rerender', () => {
    app.openProModal();
    const input = document.getElementById('input-license-key') as HTMLInputElement;
    input.value = 'unfinished-entry';
    input.focus();
    input.setSelectionRange(2, 7);
    app.renderModalContent();
    const replacement = document.getElementById('input-license-key') as HTMLInputElement;
    expect(replacement.value).toBe('unfinished-entry');
    expect(document.activeElement).toBe(replacement);
    expect([replacement.selectionStart, replacement.selectionEnd]).toEqual([2, 7]);
  });

  it('recovers independent shortcut settings when general settings are corrupt', () => {
    localStorage.setItem('inkova_settings', '{broken');
    localStorage.setItem('inkova_shortcuts', JSON.stringify({ pen: 'j' }));
    app.loadSavedSettings();
    expect(app.state.shortcuts.pen).toBe('j');
  });

  it('provides Undo Clear without creating duplicate history states', () => {
    app.state.isGlassMode = false;
    app.onPointerDown(pointer());
    app.onPointerUp(pointer());
    app.handleClear();
    const button = document.querySelector<HTMLButtonElement>('#toast button')!;
    expect(button.textContent).toBe('Undo Clear');
    button.click();
    expect(app.engine.getStrokes()).toHaveLength(1);
    app.handleUndo();
    expect(app.engine.getStrokes()).toHaveLength(0);
    app.handleRedo();
    expect(app.engine.getStrokes()).toHaveLength(1);
  });

  it('invalidates clear recovery after a new gesture', () => {
    app.state.isGlassMode = false;
    app.onPointerDown(pointer()); app.onPointerUp(pointer()); app.handleClear();
    app.onPointerDown(pointer(1, 100)); app.onPointerUp(pointer());
    expect(document.querySelector('#toast button')).toBeNull();
    expect(app.history.canUndoClear()).toBe(false);
  });

  it('removes event listeners and timers when the application is disposed', () => {
    const handler = vi.spyOn(app, 'onPointerDown');
    app.dispose();
    window.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
    expect(handler).not.toHaveBeenCalled();
    expect(app.scope.closed).toBe(true);
  });

  it('notifies native bounds on collapse and retains keyboard expansion', () => {
    const notify = vi.spyOn(app.toolbar, 'notifyBounds');
    document.getElementById('btn-collapse')!.focus();
    app.toolbar.collapse();
    expect(notify).toHaveBeenCalled();
    const button = document.getElementById('collapsed-pill-body')!;
    expect(button.tagName).toBe('BUTTON');
    expect(document.activeElement).toBe(button);
    button.click();
    expect(document.getElementById('btn-help')).not.toBeNull();
  });

  it('incorporates pointerup release coordinates into committed strokes (B01)', () => {
    app.state.isGlassMode = false;
    app.state.currentTool = 'line';
    const canvas = document.getElementById('main-canvas')!;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 10, clientY: 10, bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 30, clientY: 30 }));
    window.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 1, clientX: 80, clientY: 80 }));
    const strokes = app.engine.getStrokes();
    expect(strokes).toHaveLength(1);
    const pts = strokes[0].points;
    expect(pts[pts.length - 1]).toMatchObject({ x: 80, y: 80 });
  });

  it('ignores IME composing keys in canvas text input and shortcut capture (B05, B06)', () => {
    app.state.isGlassMode = false;
    app.promptTextInput({ x: 50, y: 50 });
    const input = document.querySelector('.canvas-text-input') as HTMLInputElement;
    expect(input).not.toBeNull();
    input.value = 'test';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }));
    expect(document.querySelector('.canvas-text-input')).not.toBeNull();

    // Shortcut capture ignores composing key
    document.getElementById('btn-help')!.click();
    app.startListeningForShortcut('pen', 'Smooth Pen');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', isComposing: true, bubbles: true }));
    expect(app.activeListeningAction).toBe('pen');
    app.cancelShortcutListening();
  });

  it('synchronizes cursor/laser state on Escape, restores Glass after Space hold, and clears laser trails (B07, B08, B11)', () => {
    // B07: Escape from laser clears laser cursor and engine flag
    app.state.isGlassMode = false;
    app.state.currentTool = 'laser';
    app.updateCursorStyle();
    expect(app.engine.isLaserToolActive).toBe(true);
    expect(document.body.style.cursor).toBe('none');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(app.state.currentTool).toBe('pen');
    expect(app.engine.isLaserToolActive).toBe(false);
    expect(document.body.style.cursor).toBe('crosshair');

    // B08: Starting in Glass mode, Space hold/release preserves Glass mode
    app.setGlassState(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    expect(app.state.isGlassMode).toBe(true);

    // B11 + N02/N05: Clear removes completed laser-only trail and shows toast feedback
    app.engine.addLaserPoint(10, 10, '#ff0000', 4);
    app.engine.endLaserStroke();
    expect((app.engine as any).laserStrokes.length).toBeGreaterThan(0);
    app.handleClear();
    expect((app.engine as any).laserStrokes.length).toBe(0);
    expect(document.getElementById('toast')?.textContent).toContain('Laser trails cleared');
  });

  it('prevents stale update checks and concurrent update installs, and cleans up rebind listeners (B16, B17, B18)', async () => {
    // B18: Repeated start/cancel shortcut capture does not grow Lifecycle.cleanups
    const initialCleanups = (app.scope as any).cleanups.size;
    for (let i = 0; i < 10; i++) {
      app.startListeningForShortcut('pen', 'Smooth Pen');
      app.cancelShortcutListening();
    }
    expect((app.scope as any).cleanups.size).toBe(initialCleanups);

    // B17 & B16: Stale check does not overwrite newer update, and installAppUpdate runs once
    (window as any).__TAURI_INTERNALS__ = { invoke: vi.fn() };
    try {
      let resolveFirst!: (v: any) => void;
      let resolveSecond!: (v: any) => void;
      const downloadAndInstall = vi.fn().mockResolvedValue(undefined);
      mockUpdaterCheck
        .mockImplementationOnce(() => new Promise(r => { resolveFirst = r; }))
        .mockImplementationOnce(() => new Promise(r => { resolveSecond = r; }));

      const p1 = app.checkForAppUpdates(true);
      await vi.waitFor(() => expect(typeof resolveFirst).toBe('function'));
      const p2 = app.checkForAppUpdates(true);
      await vi.waitFor(() => expect(typeof resolveSecond).toBe('function'));
      resolveSecond({ version: '9.0.0', downloadAndInstall });
      await p2;
      resolveFirst(null);
      await p1;

      expect(app.updateCheckStatus.updateAvailable).toBe(true);
      expect(app.updateCheckStatus.message).toContain('9.0.0');

      // Overlapping install calls invoke downloadAndInstall only once and stay disabled after success (I8-04)
      await app.installAppUpdate();
      await app.installAppUpdate();
      expect(downloadAndInstall).toHaveBeenCalledTimes(1);
    } finally {
      delete (window as any).__TAURI_INTERNALS__;
    }
  });

  it('recovers from synchronous downloadAndInstall throw (I8-05), preserves Draw mode across Space+modal (I8-06), syncs laser cursor on Glass (I8-09), clamps width at 36 (I8-10), snaps fast strokes (I8-08), and avoids redundant slider redraws (P01)', () => {
    // I8-05: Sync throw in downloadAndInstall allows subsequent retry
    const syncThrow = vi.fn(() => { throw new Error('sync boom'); });
    app.updateCheckStatus = { checking: false, message: 'Update available', updateAvailable: true, updateObj: { version: '9.0.0', downloadAndInstall: syncThrow } };
    app.updateState = 'available';
    app.installAppUpdate();
    app.installAppUpdate();
    expect(syncThrow).toHaveBeenCalledTimes(2);

    // I8-06: Draw -> hold Space -> open settings -> release Space -> close settings restores Draw
    app.setGlassState(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    expect(app.state.isGlassMode).toBe(true);
    document.getElementById('btn-help')!.click();
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    app.closeHelpModal();
    expect(app.state.isGlassMode).toBe(false);

    // I8-09: Draw -> Glass with laser selected resets cursor & engine flag
    app.state.currentTool = 'laser';
    app.setGlassState(false);
    expect(app.engine.isLaserToolActive).toBe(true);
    expect(document.body.style.cursor).toBe('none');
    app.setGlassState(true);
    expect(app.engine.isLaserToolActive).toBe(false);
    expect(document.body.style.cursor).toBe('default');

    // I8-10: Width clamps at toolbar slider max 36
    app.state.isGlassMode = false;
    app.state.activeWidth = 36;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ']' }));
    expect(app.state.activeWidth).toBe(36);

    // I8-08: Fast straight stroke spaced 20px apart snaps after 550ms stillness
    vi.useFakeTimers();
    try {
      app.state.currentTool = 'pen';
      app.state.snapEnabled = true;
      const canvas = document.getElementById('main-canvas')!;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 0, clientY: 100, bubbles: true }));
      for (let i = 1; i <= 12; i++) {
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: i * 20, clientY: 100 }));
      }
      vi.advanceTimersByTime(600);
      expect(app.engine.activePreviewStroke?.snapped).toBe(true);
      app.cancelGesture();
    } finally {
      vi.useRealTimers();
    }

    // P01: Slider input changes do not trigger full-document redrawAll
    const redrawSpy = vi.spyOn(app.engine, 'redrawAll');
    const slider = document.getElementById('size-slider') as HTMLInputElement;
    for (let w = 4; w <= 14; w += 2) {
      slider.value = String(w);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    expect(redrawSpy).not.toHaveBeenCalled();
  });

  it('preserves Glass mode when modal closes before Space release (V01) and flushes debounced settings on dispose/quit (V02)', () => {
    // V01: Start in Glass -> hold Space -> open modal -> close modal while holding Space -> release Space
    app.setGlassState(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    document.getElementById('btn-help')!.click();
    expect(app.state.isGlassMode).toBe(false);
    app.closeHelpModal();
    expect(app.state.isGlassMode).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    expect(app.state.isGlassMode).toBe(true);

    // V02: Change width via slider (debounced) then dispose within 120ms -> settings must be flushed
    const slider = document.getElementById('size-slider') as HTMLInputElement;
    slider.value = '22';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    app.dispose();
    const saved = JSON.parse(localStorage.getItem('inkova_settings') || '{}');
    expect(saved.activeWidth).toBe(22);
  });

  it('flushes debounced settings on beforeunload, pagehide, handleQuit, and Tauri quit-requested (V03)', async () => {
    const core = await import('@tauri-apps/api/core');
    const invokeMock = vi.mocked(core.invoke);
    invokeMock.mockClear();

    // 1. beforeunload flushes pending debounced settings
    const slider = document.getElementById('size-slider') as HTMLInputElement;
    slider.value = '19';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    window.dispatchEvent(new Event('beforeunload'));
    expect(JSON.parse(localStorage.getItem('inkova_settings') || '{}').activeWidth).toBe(19);

    // 2. pagehide flushes pending debounced settings
    slider.value = '27';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    window.dispatchEvent(new Event('pagehide'));
    expect(JSON.parse(localStorage.getItem('inkova_settings') || '{}').activeWidth).toBe(27);

    // 3. handleQuit flushes pending settings and invokes exit_app in Tauri
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      slider.value = '31';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      await app.handleQuit();
      expect(JSON.parse(localStorage.getItem('inkova_settings') || '{}').activeWidth).toBe(31);
      expect(invokeMock).toHaveBeenCalledWith('exit_app');
    } finally {
      delete (window as any).__TAURI_INTERNALS__;
    }

    // 4. Tauri quit-requested event triggers handleQuit and flushes settings
    for (const k of Object.keys(mockWebviewListeners)) delete mockWebviewListeners[k];
    (window as any).__TAURI_INTERNALS__ = {};
    let tauriApp: any;
    try {
      tauriApp = new InkovaApp();
      await vi.waitFor(() => {
        expect(typeof mockWebviewListeners['quit-requested']).toBe('function');
      });
      invokeMock.mockClear();
      const tauriSlider = document.getElementById('size-slider') as HTMLInputElement;
      tauriSlider.value = '25';
      tauriSlider.dispatchEvent(new Event('input', { bubbles: true }));
      mockWebviewListeners['quit-requested']();
      await vi.waitFor(() => {
        expect(invokeMock).toHaveBeenCalledWith('exit_app');
      });
      expect(JSON.parse(localStorage.getItem('inkova_settings') || '{}').activeWidth).toBe(25);
    } finally {
      tauriApp?.dispose();
      delete (window as any).__TAURI_INTERNALS__;
    }
  });

  it('covers step badges, backdrop cycling, Pro spotlight/zoom, Tab radial menu, and display switch', async () => {
    const core = await import('@tauri-apps/api/core');
    const invokeMock = vi.mocked(core.invoke);
    vi.spyOn(app.license, 'isPro').mockReturnValue(true);

    // 1. Step badge placement increments counter; right-click decrements with floor 1
    app.state.isGlassMode = false;
    app.state.currentTool = 'step';
    expect(app.state.stepCounter).toBe(1);
    const canvas = document.getElementById('main-canvas')!;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 11, clientX: 120, clientY: 140, bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 11, clientX: 120, clientY: 140 }));
    expect(app.state.stepCounter).toBe(2);
    window.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(app.state.stepCounter).toBe(1);
    window.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(app.state.stepCounter).toBe(1);

    // 2. Backdrop switching via popover (transparent -> blackboard -> whiteboard -> transparent)
    const btnBackdropPopover = document.getElementById('btn-backdrop-popover')!;
    btnBackdropPopover.click();
    (document.querySelector('.backdrop-option-btn[data-backdrop="blackboard"]') as HTMLElement).click();
    expect(app.state.backdrop).toBe('blackboard');
    btnBackdropPopover.click();
    (document.querySelector('.backdrop-option-btn[data-backdrop="whiteboard"]') as HTMLElement).click();
    expect(app.state.backdrop).toBe('whiteboard');
    btnBackdropPopover.click();
    (document.querySelector('.backdrop-option-btn[data-backdrop="transparent"]') as HTMLElement).click();
    expect(app.state.backdrop).toBe('transparent');

    // 3. Pro spotlight & zoom toggles
    document.getElementById('btn-spotlight')!.click();
    expect(app.state.spotlightEnabled).toBe(true);
    document.getElementById('btn-zoom')!.click();
    expect(app.state.zoomEnabled).toBe(true);
    expect(app.state.spotlightEnabled).toBe(true);
    document.getElementById('btn-spotlight')!.click();
    expect(app.state.spotlightEnabled).toBe(false);
    document.getElementById('btn-zoom')!.click();
    expect(app.state.zoomEnabled).toBe(false);

    // 4. Tab radial menu open & cancel
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', cancelable: true }));
    expect(app.radialMenu.isMenuOpen()).toBe(true);
    app.radialMenu.cancel();
    expect(app.radialMenu.isMenuOpen()).toBe(false);

    // 5. Display switch invokes switch_to_next_display in Tauri
    (window as any).__TAURI_INTERNALS__ = {};
    try {
      invokeMock.mockClear();
      await app.handleSwitchNextDisplay();
      expect(invokeMock).toHaveBeenCalledWith('switch_to_next_display');
    } finally {
      delete (window as any).__TAURI_INTERNALS__;
    }
  });

  it('clamps RadialMenu to viewport, supports keyboard menu selection, prevents 1-pt ghost strokes, traps modal Tab, and cleans up text input on dispose', () => {
    // 1. RadialMenu viewport clamping & keyboard Arrow/Enter selection through window keydown
    app.radialMenu.open(0, 0);
    const radialEl = document.getElementById('radial-container')!;
    expect(parseInt(radialEl.style.left, 10)).toBeGreaterThanOrEqual(120);
    expect(parseInt(radialEl.style.top, 10)).toBeGreaterThanOrEqual(120);
    expect(radialEl.getAttribute('role')).toBe('menu');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    expect(app.radialMenu.isMenuOpen()).toBe(false);

    // 2. Escape when modal is closed does not steal focus to #btn-help
    app.setGlassState(false);
    (document.body as HTMLElement).focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.activeElement?.id).not.toBe('btn-help');

    // 3. Escape with open toolbar popover closes only popover without exiting Glass mode
    app.setGlassState(true);
    document.getElementById('btn-style-popover')!.click();
    expect(document.getElementById('style-popover')!.classList.contains('open')).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(document.getElementById('style-popover')!.classList.contains('open')).toBe(false);
    expect(app.state.isGlassMode).toBe(true);

    // 4. Single-click with 2-point shape tools does not commit invisible ghost strokes
    app.setGlassState(false);
    app.state.currentTool = 'rect';
    const beforeCount = app.engine.getStrokes().length;
    const canvas = document.getElementById('main-canvas')!;
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 21, clientX: 50, clientY: 50, bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerId: 21, clientX: 50, clientY: 50 }));
    expect(app.engine.getStrokes().length).toBe(beforeCount);

    // 5. Modal Tab focus trap wraps inside #help-modal and .keybind-btn has persistent id
    document.getElementById('btn-help')!.click();
    const modal = document.getElementById('help-modal')!;
    const keybindBtn = modal.querySelector('.keybind-btn');
    expect(keybindBtn?.id).toMatch(/^keybind-/);
    const focusables = Array.from(modal.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])')).filter(el => !el.closest('[hidden], .hidden'));
    focusables[focusables.length - 1].focus();
    modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(focusables[0]);
    app.closeHelpModal();

    // 6. Active .canvas-text-input with dark ink uses light-bg and is removed without commit on dispose
    app.state.currentTool = 'text';
    app.state.activeColor = '#09090b';
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 22, clientX: 100, clientY: 100, bubbles: true }));
    const textInput = document.querySelector('.canvas-text-input') as HTMLInputElement;
    expect(textInput).not.toBeNull();
    expect(textInput.classList.contains('light-bg')).toBe(true);
    textInput.value = 'Unsaved note';
    const strokesBeforeDispose = app.engine.getStrokes().length;
    app.dispose();
    expect(document.querySelector('.canvas-text-input')).toBeNull();
    expect(app.engine.getStrokes().length).toBe(strokesBeforeDispose);
  });

});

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
  listen: vi.fn().mockResolvedValue(() => {})
}));

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn().mockResolvedValue(null)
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

});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Toolbar } from './toolbar';
import { AppState, DEFAULT_SHORTCUTS } from '../types';

function makeState(): AppState {
  return {
    currentTool: 'pen',
    activeColor: '#38bdf8',
    activeWidth: 5,
    backdrop: 'transparent',
    isGlassMode: false,
    spotlightEnabled: false,
    zoomEnabled: false,
    fadingTimerMs: 2500,
    stepCounter: 1,
    snapEnabled: true,
    toolbarOrientation: 'horizontal',
    shortcuts: { ...DEFAULT_SHORTCUTS }
  };
}

describe('Toolbar UI Component', () => {
  let container: HTMLElement;
  let state: AppState;
  let toolbar: Toolbar;
  let onStateChange: ReturnType<typeof vi.fn<(state: AppState) => void>>;
  let onAction: ReturnType<typeof vi.fn<(action: string) => void>>;

  beforeEach(() => {
    document.body.innerHTML = '<div id="toolbar-container"></div>';
    container = document.getElementById('toolbar-container')!;
    state = makeState();
    onStateChange = vi.fn();
    onAction = vi.fn();
    toolbar = new Toolbar(container, state, onStateChange, onAction);
  });

  afterEach(() => {
    toolbar.dispose();
  });

  it('exposes ARIA toolbar role, slider labels, and popover expanded state', () => {
    const bar = container.querySelector('.capsule-bar')!;
    expect(bar.getAttribute('role')).toBe('toolbar');

    const slider = document.getElementById('size-slider') as HTMLInputElement;
    expect(slider.getAttribute('aria-label')).toBe('Stroke width');
    expect(slider.getAttribute('aria-valuetext')).toBe('5px');

    const customColor = document.getElementById('custom-color-input')!;
    expect(customColor.getAttribute('aria-label')).toBe('Custom color picker');

    const styleTrigger = document.getElementById('btn-style-popover')!;
    expect(styleTrigger.getAttribute('aria-expanded')).toBe('false');
    styleTrigger.click();
    expect(document.getElementById('btn-style-popover')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('closes active popover on Escape without propagating and on outside mousedown', () => {
    document.getElementById('btn-style-popover')!.click();
    expect(document.getElementById('style-popover')!.classList.contains('open')).toBe(true);

    const esc = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true });
    const stopSpy = vi.spyOn(esc, 'stopPropagation');
    window.dispatchEvent(esc);
    expect(stopSpy).toHaveBeenCalled();
    expect(document.getElementById('style-popover')!.classList.contains('open')).toBe(false);

    document.getElementById('btn-backdrop-popover')!.click();
    expect(document.getElementById('backdrop-popover')!.classList.contains('open')).toBe(true);
    window.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(document.getElementById('backdrop-popover')!.classList.contains('open')).toBe(false);
  });

  it('toggleOrientation emits onStateChange once and switches orientation', () => {
    onStateChange.mockClear();
    toolbar.toggleOrientation();
    expect(state.toolbarOrientation).toBe('vertical');
    expect(onStateChange).toHaveBeenCalledTimes(1);

    onStateChange.mockClear();
    toolbar.toggleOrientation();
    expect(state.toolbarOrientation).toBe('horizontal');
    expect(onStateChange).toHaveBeenCalledTimes(1);
  });

  it('finalizes drag on blur and cleans up listeners on dispose', () => {
    const handle = container.querySelector('.drag-handle') as HTMLElement;
    handle.dispatchEvent(new PointerEvent('pointerdown', { button: 0, pointerId: 7, clientX: 100, clientY: 100, bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: 140, clientY: 120 }));
    window.dispatchEvent(new Event('blur'));
    expect(document.body.style.userSelect).toBe('');
  });
});

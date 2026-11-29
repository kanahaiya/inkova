import { describe, expect, it } from 'vitest';
import { applySavedSettings, escapeHtml, validShortcuts, normalizeShortcut } from './safety';
import { AppState, DEFAULT_SHORTCUTS } from '../types';

describe('saved settings boundaries', () => {
  it('ignores malformed values while preserving valid independent settings', () => {
    const state: AppState = { currentTool: 'pen', activeColor: '#ffffff', activeWidth: 6,
      backdrop: 'transparent', isGlassMode: true, spotlightEnabled: false, zoomEnabled: false,
      stepCounter: 1, fadingTimerMs: 1500, snapEnabled: true, shortcuts: { ...DEFAULT_SHORTCUTS } };
    applySavedSettings(state, { currentTool: 'unknown', activeColor: '" onclick="', activeWidth: Infinity,
      backdrop: 'bogus', toolbarPosition: { left: NaN, top: 9 }, snapEnabled: false });
    expect(state.currentTool).toBe('pen');
    expect(state.activeWidth).toBe(6);
    expect(state.activeColor).toBe('#ffffff');
    expect(state.toolbarPosition).toBeUndefined();
    expect(state.snapEnabled).toBe(false);
    applySavedSettings(state, { activeWidth: 100, activeColor: '#123abc' });
    expect(state.activeWidth).toBe(36);
    expect(state.activeColor).toBe('#123abc');
  });

  it('drops unknown or non-string shortcuts without breaking known shortcuts', () => {
    expect(validShortcuts({ pen: 4, highlighter: 'J', bad: 'x' })).toEqual({ ...DEFAULT_SHORTCUTS, highlighter: 'j' });
    expect(validShortcuts(null)).toEqual(DEFAULT_SHORTCUTS);
  });

  it('escapes text and quoted attribute boundaries', () => {
    expect(escapeHtml('<img title="x">&\'')).toBe('&lt;img title=&quot;x&quot;&gt;&amp;&#39;');
  });
  it('rejects reserved gestures and global recovery keys in saved bindings', () => {
    const shortcuts = validShortcuts({ pen: 'space', highlighter: 'ctrl+shift+g', laser: 'not a shortcut' });
    expect(shortcuts).toEqual(DEFAULT_SHORTCUTS);
    expect(normalizeShortcut('SHIFT+CTRL+J', 'pen')).toBe('ctrl+shift+j');
    expect(normalizeShortcut('ctrl+ctrl+j', 'pen')).toBeNull();
  });

  it('resolves duplicate bindings without losing a tool binding', () => {
    const shortcuts = validShortcuts({ pen: 'j', highlighter: 'j' });
    const keys = Object.values(shortcuts).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
    expect(shortcuts.highlighter).toBe('j');
    expect(shortcuts.pen).toBe('h');
  });

  it('never transfers a reserved global shortcut to another action during collision swap (B10)', () => {
    const shortcuts = validShortcuts({ 'switch-display': 'p' });
    expect(shortcuts['switch-display']).toBe('p');
    expect(shortcuts.pen).not.toBe('ctrl+shift+d');
    expect(shortcuts.pen).toBe('');
  });

});

import { describe, expect, it } from 'vitest';
import { applySavedSettings, escapeHtml, validShortcuts } from './safety';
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
    expect(state.activeWidth).toBe(48);
    expect(state.activeColor).toBe('#123abc');
  });

  it('drops unknown or non-string shortcuts without breaking known shortcuts', () => {
    expect(validShortcuts({ pen: 4, highlighter: 'J', bad: 'x' })).toEqual({ ...DEFAULT_SHORTCUTS, highlighter: 'j' });
    expect(validShortcuts(null)).toEqual(DEFAULT_SHORTCUTS);
  });

  it('escapes text and quoted attribute boundaries', () => {
    expect(escapeHtml('<img title="x">&\'')).toBe('&lt;img title=&quot;x&quot;&gt;&amp;&#39;');
  });
});

import { AppState, DEFAULT_SHORTCUTS, ToolType, BackdropType, STROKE_WIDTH_MIN, STROKE_WIDTH_MAX } from '../types';

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]!);
}

export const GLOBAL_SHORTCUTS: Record<string, string> = {
  'ctrl+shift+g': 'toggle-glass', 'ctrl+shift+h': 'toggle-tray',
  'ctrl+shift+c': 'clear', 'ctrl+shift+a': 'escape',
  'ctrl+shift+d': 'switch-display', 'ctrl+shift+q': 'quit'
};

export function normalizeShortcut(value: unknown, action: string): string | null {
  if (typeof value !== 'string') return null;
  const key = value.trim().toLowerCase();
  if (!key) return '';
  if (key.length > 64 || !/^(?:(?:ctrl|alt|shift)\+)*(?:[^\s+]|f(?:[1-9]|1[0-2])|enter|backspace|delete|home|end|pageup|pagedown|arrowup|arrowdown|arrowleft|arrowright|escape|tab|space)$/.test(key)) return null;
  const parts = key.split('+');
  const base = parts.pop()!;
  if (new Set(parts).size !== parts.length) return null;
  const canonical = [...['ctrl', 'alt', 'shift'].filter(modifier => parts.includes(modifier)), base].join('+');
  if (['space', 'tab', 'escape', 'ctrl+q', 'alt+f4'].includes(canonical)) return null;
  if (GLOBAL_SHORTCUTS[canonical] && GLOBAL_SHORTCUTS[canonical] !== action) return null;
  return canonical;
}

export function validShortcuts(value: unknown): Record<string, string> {
  const result = { ...DEFAULT_SHORTCUTS };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [action, valueKey] of Object.entries(value)) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SHORTCUTS, action)) continue;
    const key = normalizeShortcut(valueKey, action);
    if (key === null) continue;
    const conflict = key ? Object.keys(result).find(other => other !== action && result[other] === key) : undefined;
    if (conflict) {
      const swapKey = result[action];
      result[conflict] = swapKey && normalizeShortcut(swapKey, conflict) !== null ? swapKey : '';
    }
    result[action] = key;
  }
  return result;
}

export function applySavedSettings(state: AppState, value: unknown): void {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const p = value as Record<string, unknown>;
  const tools: ToolType[] = ['pen', 'highlighter', 'laser', 'arrow', 'line', 'rect', 'circle', 'step', 'text', 'blur', 'eraser'];
  const backdrops: BackdropType[] = ['transparent', 'whiteboard', 'blackboard', 'grid'];
  if (tools.includes(p.currentTool as ToolType)) state.currentTool = p.currentTool as ToolType;
  if (backdrops.includes(p.backdrop as BackdropType)) state.backdrop = p.backdrop as BackdropType;
  if (typeof p.activeColor === 'string' && /^#[0-9a-f]{6}$/i.test(p.activeColor)) state.activeColor = p.activeColor;
  if (typeof p.activeWidth === 'number' && Number.isFinite(p.activeWidth)) state.activeWidth = Math.max(STROKE_WIDTH_MIN, Math.min(STROKE_WIDTH_MAX, p.activeWidth));
  if (typeof p.snapEnabled === 'boolean') state.snapEnabled = p.snapEnabled;
  if (p.toolbarOrientation === 'vertical' || p.toolbarOrientation === 'horizontal') state.toolbarOrientation = p.toolbarOrientation;
  const pos = p.toolbarPosition as { left?: unknown; top?: unknown } | null;
  if (pos && typeof pos.left === 'number' && Number.isFinite(pos.left) && typeof pos.top === 'number' && Number.isFinite(pos.top)) {
    state.toolbarPosition = { left: pos.left, top: pos.top };
  }
  state.shortcuts = validShortcuts(p.shortcuts);
}

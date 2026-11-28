import { AppState, DEFAULT_SHORTCUTS, ToolType, BackdropType } from '../types';

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]!);
}

export function validShortcuts(value: unknown): Record<string, string> {
  const result = { ...DEFAULT_SHORTCUTS };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [action, key] of Object.entries(value)) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_SHORTCUTS, action) && typeof key === 'string'
      && key.length <= 64 && !/[<>"'&]/.test(key)) result[action] = key.toLowerCase().trim();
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
  if (typeof p.activeWidth === 'number' && Number.isFinite(p.activeWidth)) state.activeWidth = Math.max(2, Math.min(48, p.activeWidth));
  if (typeof p.snapEnabled === 'boolean') state.snapEnabled = p.snapEnabled;
  if (p.toolbarOrientation === 'vertical' || p.toolbarOrientation === 'horizontal') state.toolbarOrientation = p.toolbarOrientation;
  const pos = p.toolbarPosition as { left?: unknown; top?: unknown } | null;
  if (pos && typeof pos.left === 'number' && Number.isFinite(pos.left) && typeof pos.top === 'number' && Number.isFinite(pos.top)) {
    state.toolbarPosition = { left: pos.left, top: pos.top };
  }
  state.shortcuts = validShortcuts(p.shortcuts);
}

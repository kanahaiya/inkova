import { GLOBAL_SHORTCUTS, validShortcuts } from './safety';
import { Lifecycle } from '../lifecycle';
import { ToolType, DEFAULT_SHORTCUTS } from '../types';
import { DiagnosticsManager } from '../observability/telemetry';

export function eventToShortcutKey(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey && (e.ctrlKey || e.altKey || e.metaKey || /^[a-z]$/i.test(e.key))) parts.push('shift');

  const key = e.key.toLowerCase();
  if (['control', 'alt', 'shift', 'meta'].includes(key)) {
    return '';
  }

  if (e.code === 'Space') {
    parts.push('space');
  } else if (e.code === 'Escape') {
    parts.push('escape');
  } else {
    parts.push(key);
  }

  return parts.join('+');
}

export type ActionType = 'undo' | 'redo' | 'clear' | 'toggle-glass' | 'spotlight' | 'zoom' | 'snapshot' | 'escape' | 'help' | 'toggle-tray' | 'hide-tray' | 'toggle-orientation' | 'switch-display' | 'quit';

export class HotkeyManager {
  private scope = new Lifecycle();

  dispose() { this.scope.dispose(); }
  private onToolSelect: (tool: ToolType) => void;
  private onAction: (action: ActionType) => void;
  private onTemporaryGlass: (active: boolean, shouldFocus?: boolean) => void;
  private onRadialToggle: (active: boolean) => void;
  private onColorIndex: (index: number) => void;
  private onSizeDelta: (delta: number) => void;

  private shortcuts: Record<string, string> = { ...DEFAULT_SHORTCUTS };
  private shortcutLookup = new Map<string, string>();
  private registeredGlobalShortcuts = new Set<string>();
  private failedGlobalShortcuts: string[] = [];

  public getFailedGlobalShortcuts(): string[] {
    return [...this.failedGlobalShortcuts];
  }

  private isSpaceHeld = false;
  private isTabHeld = false;

  constructor(options: {
    onToolSelect: (tool: ToolType) => void;
    onAction: (action: ActionType) => void;
    onTemporaryGlass: (active: boolean, shouldFocus?: boolean) => void;
    onRadialToggle: (active: boolean) => void;
    onColorIndex: (index: number) => void;
    onSizeDelta: (delta: number) => void;
    shortcuts?: Record<string, string>;
  }) {
    this.onToolSelect = options.onToolSelect;
    this.onAction = options.onAction;
    this.onTemporaryGlass = options.onTemporaryGlass;
    this.onRadialToggle = options.onRadialToggle;
    this.onColorIndex = options.onColorIndex;
    this.onSizeDelta = options.onSizeDelta;

    this.updateShortcuts(options.shortcuts || DEFAULT_SHORTCUTS);
    this.attach();
    this.registerGlobalShortcuts();
  }

  public updateShortcuts(shortcuts: Record<string, string>) {
    this.shortcuts = validShortcuts(shortcuts);
    this.shortcutLookup.clear();
    for (const [action, key] of Object.entries(this.shortcuts)) {
      if (key) {
        this.shortcutLookup.set(key.toLowerCase().trim(), action);
      }
    }
  }

  public getShortcuts(): Record<string, string> {
    return { ...this.shortcuts };
  }

  private async registerGlobalShortcuts() {
    try {
      if (typeof (window as any).__TAURI_INTERNALS__ !== 'undefined') {
        const { register, unregister, unregisterAll } = await import('@tauri-apps/plugin-global-shortcut');

        if (this.scope.closed) return;
        // Unregister existing shortcuts first to avoid collision errors across reloads
        try {
          await unregisterAll();
        } catch {}

        const bindings: [string, ActionType][] = [
          ['CommandOrControl+Shift+G', 'toggle-glass'],
          ['CommandOrControl+Shift+H', 'toggle-tray'],
          ['CommandOrControl+Shift+C', 'clear'],
          ['CommandOrControl+Shift+A', 'escape'],
          ['CommandOrControl+Shift+D', 'switch-display'],
          ['CommandOrControl+Shift+Q', 'quit'],
        ];
        this.failedGlobalShortcuts = [];
        for (const [shortcut, action] of bindings) {
          if (this.scope.closed) return;
          try {
            await register(shortcut, (event) => {
              if (!this.scope.closed && event.state === 'Pressed') this.onAction(action);
            });
            const canonicalKey = shortcut.toLowerCase().replace('commandorcontrol', 'ctrl');
            this.registeredGlobalShortcuts.add(canonicalKey);
            this.scope.add(() => {
              this.registeredGlobalShortcuts.delete(canonicalKey);
              void unregister(shortcut).catch(() => {});
            });
          } catch (error) {
            this.failedGlobalShortcuts.push(shortcut);
            console.warn(`Could not register ${shortcut}:`, error);
            try {
              DiagnosticsManager.getInstance().log('warn', 'ui', `Global shortcut registration failed for ${shortcut}`, { error: String(error) });
            } catch {}
          }
        }
      }
    } catch (err) {
      console.warn('Global shortcuts registration skipped or unavailable:', err);
    }
  }

  private attach() {
    this.scope.listen(window, 'keydown', (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const modal = document.querySelector('#help-modal:not(.hidden)');
      if (modal) {
        if (e.key === 'Tab') {
          const items = Array.from(modal.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'));
          const first = items[0], last = items[items.length - 1];
          if (first && (!modal.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last))) {
            (e.shiftKey ? last : first).focus();
            e.preventDefault();
          }
        }
        if (e.key === 'Escape') {
          this.onAction('escape');
          e.preventDefault();
        }
        return;
      }
      const editable = target?.closest('[contenteditable]');
      if (target?.closest('input, textarea, select') || (editable && editable.getAttribute('contenteditable') !== 'false')) return;

      if (target?.closest('button') && [' ', 'Enter', 'Tab'].includes(e.key)) return;

      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'z' && !this.shortcutLookup.has('ctrl+shift+z')) {
        this.onAction('redo');
        e.preventDefault();
        return;
      }

      // Hold Space for Temporary Glass (Click-Through)
      if (e.code === 'Space' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !this.isSpaceHeld) {
        this.isSpaceHeld = true;
        this.onTemporaryGlass(true);
        e.preventDefault();
        return;
      }

      // Hold Tab for Radial Menu
      if (e.code === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !this.isTabHeld) {
        this.isTabHeld = true;
        this.onRadialToggle(true);
        e.preventDefault();
        return;
      }

      if (typeof (window as any).__TAURI_INTERNALS__ !== 'undefined' && this.registeredGlobalShortcuts.has(eventToShortcutKey(e))) return;

      // Fallback for system global shortcuts when global registration failed or running in browser
      const pressedShortcut = eventToShortcutKey(e);
      if (pressedShortcut && GLOBAL_SHORTCUTS[pressedShortcut] && !this.registeredGlobalShortcuts.has(pressedShortcut)) {
        this.onAction(GLOBAL_SHORTCUTS[pressedShortcut] as ActionType);
        e.preventDefault();
        return;
      }

      // Match dynamic user-defined shortcuts
      if (pressedShortcut && this.shortcutLookup.has(pressedShortcut)) {
        const target = this.shortcutLookup.get(pressedShortcut)!;
        const tools: ToolType[] = ['pen', 'highlighter', 'laser', 'arrow', 'line', 'rect', 'circle', 'step', 'blur', 'text', 'eraser'];
        if (tools.includes(target as ToolType)) {
          this.onToolSelect(target as ToolType);
          e.preventDefault();
          return;
        }

        const actions = ['undo', 'redo', 'clear', 'toggle-glass', 'spotlight', 'zoom', 'snapshot', 'escape', 'help', 'toggle-tray', 'hide-tray', 'toggle-orientation', 'switch-display', 'quit'];
        if (actions.includes(target)) {
          this.onAction(target as any);
          e.preventDefault();
          return;
        }
      }

      // System Emergency Fallbacks
      // Exit / Quit Hotkey (Alt+F4 or Ctrl+Q)
      if ((e.altKey && e.key === 'F4') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'q')) {
        this.onAction('quit');
        e.preventDefault();
        return;
      }

      // Escape reset
      if (e.key === 'Escape') {
        this.onAction('escape');
        e.preventDefault();
        return;
      }

      // Quick Color Digits (1..8)
      if (e.key >= '1' && e.key <= '8' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        this.onColorIndex(parseInt(e.key, 10) - 1);
        return;
      }

      // Quick Stroke Width Adjustments ([ / ])
      if (e.key === '[' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        this.onSizeDelta(-2);
        return;
      }
      if (e.key === ']' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        this.onSizeDelta(2);
        return;
      }
    });

    this.scope.listen(window, 'keyup', (e) => {
      if (e.code === 'Space' && this.isSpaceHeld) {
        this.isSpaceHeld = false;
        this.onTemporaryGlass(false);
        e.preventDefault();
      }

      if (e.code === 'Tab' && this.isTabHeld) {
        this.isTabHeld = false;
        this.onRadialToggle(false);
        e.preventDefault();
      }
    });

    this.scope.listen(window, 'blur', () => {
      if (this.isSpaceHeld) {
        this.isSpaceHeld = false;
        this.onTemporaryGlass(false, false);
      }
      if (this.isTabHeld) {
        this.isTabHeld = false;
        this.onRadialToggle(false);
      }
    });
  }
}

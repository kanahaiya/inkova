/** Own listeners and timers so replacing an app does not leave live callbacks behind. */
export class Lifecycle {
  closed = false;
  private timers = new Map<number, () => void>();
  private cleanups = new Set<() => void>();

  add(cleanup: () => void): () => void {
    if (this.closed) { cleanup(); return () => {}; }
    let active = true;
    const remove = () => { if (!active) return; active = false; this.cleanups.delete(remove); cleanup(); };
    this.cleanups.add(remove);
    return remove;
  }

  listen<K extends keyof WindowEventMap>(target: EventTarget, type: K,
    callback: (event: WindowEventMap[K]) => void, options?: AddEventListenerOptions): () => void {
    target.addEventListener(type, callback as EventListener, options);
    return this.add(() => target.removeEventListener(type, callback as EventListener, options));
  }

  timeout(callback: () => void, delay: number): number {
    let cleanup: () => void;
    const id = window.setTimeout(() => { cleanup(); if (!this.closed) callback(); }, delay);
    cleanup = this.add(() => { window.clearTimeout(id); this.timers.delete(id); });
    if (!this.closed) this.timers.set(id, cleanup);
    return id;
  }

  clearTimeout(id: number): void { this.timers.get(id)?.(); }

  dispose(): void {
    this.closed = true;
    for (const cleanup of [...this.cleanups]) cleanup();
  }
}

import { afterEach, expect, it, vi } from 'vitest';
import { Lifecycle } from './lifecycle';

afterEach(() => vi.useRealTimers());

it('cancels timers and listeners on disposal, including late cleanup registration', () => {
  vi.useFakeTimers();
  const scope = new Lifecycle();
  const callback = vi.fn();
  scope.listen(window, 'resize', callback);
  scope.timeout(callback, 100);
  scope.dispose();
  scope.dispose();
  window.dispatchEvent(new Event('resize'));
  vi.runAllTimers();
  expect(callback).not.toHaveBeenCalled();
  const late = vi.fn();
  scope.add(late);
  expect(late).toHaveBeenCalledOnce();
});

it('cancels individual timers without cancelling other work', () => {
  vi.useFakeTimers();
  const scope = new Lifecycle();
  const cancelled = vi.fn();
  const retained = vi.fn();
  scope.clearTimeout(scope.timeout(cancelled, 100));
  scope.timeout(retained, 100);
  vi.runAllTimers();
  expect(cancelled).not.toHaveBeenCalled();
  expect(retained).toHaveBeenCalledOnce();
  scope.dispose();
});

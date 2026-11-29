import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LicenseManager } from './licenseManager';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockResolvedValue(false)
}));

describe('LicenseManager (Lemon Squeezy Integration)', () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ activated: true, deactivated: true, instance: { id: 'test-instance' }, license_key: { status: 'active', expires_at: null } })
    }));
    localStorage.clear();
    const mgr = LicenseManager.getInstance();
    mgr.reset();
  });

  it('initializes with free plan by default', () => {
    const mgr = LicenseManager.getInstance();
    expect(mgr.isPro()).toBe(false);
    expect(mgr.getState().licenseKey).toBeNull();
  });

  it('correctly identifies locked Pro tools on free plan', () => {
    const mgr = LicenseManager.getInstance();
    expect(mgr.isToolLocked('pen')).toBe(false);
    expect(mgr.isToolLocked('rect')).toBe(false);
    expect(mgr.isToolLocked('laser')).toBe(true);
    expect(mgr.isToolLocked('spotlight')).toBe(true);
    expect(mgr.isToolLocked('zoom')).toBe(true);
    expect(mgr.isToolLocked('blur')).toBe(true);
    expect(mgr.isToolLocked('step')).toBe(true);
  });

  it('activates Pro via provider response and unlocks all tools', async () => {
    const mgr = LicenseManager.getInstance();
    const result = await mgr.activate('test-purchased-license');
    expect(result.success).toBe(true);
    expect(mgr.isPro()).toBe(true);
    expect(mgr.getState().licenseKey).toBe('test-purchased-license');

    // All tools should now be unlocked
    expect(mgr.isToolLocked('laser')).toBe(false);
    expect(mgr.isToolLocked('spotlight')).toBe(false);
    expect(mgr.isToolLocked('zoom')).toBe(false);
    expect(mgr.isToolLocked('blur')).toBe(false);
    expect(mgr.isToolLocked('step')).toBe(false);
  });

  it('rejects empty license key', async () => {
    const mgr = LicenseManager.getInstance();
    const result = await mgr.activate('   ');
    expect(result.success).toBe(false);
    expect(mgr.isPro()).toBe(false);
  });

  it('deactivates license and re-locks Pro tools', async () => {
    const mgr = LicenseManager.getInstance();
    await mgr.activate('test-purchased-license');
    expect(mgr.isPro()).toBe(true);

    const deact = await mgr.deactivate();
    expect(deact.success).toBe(true);
    expect(mgr.isPro()).toBe(false);
    expect(mgr.isToolLocked('spotlight')).toBe(true);
  });

  it('generates and persists device instance name', () => {
    const mgr = LicenseManager.getInstance();
    const name1 = mgr.getDeviceInstanceName();
    const name2 = mgr.getDeviceInstanceName();
    expect(name1).toBe(name2);
    expect(name1.startsWith('Inkova-PC-')).toBe(true);
  });
  it('rejects former demo keys without contacting the provider', async () => {
    expect((await LicenseManager.getInstance().activate('INKOVA-PRO-DEMO')).success).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps activation details when releasing a device fails', async () => {
    const mgr = LicenseManager.getInstance();
    await mgr.activate('purchased-key');
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Unavailable' }) } as Response);
    expect((await mgr.deactivate()).success).toBe(false);
    expect(mgr.isPro()).toBe(true);
    expect(mgr.getState().instanceId).toBe('test-instance');
  });

  it('keeps the license on network failure so deactivation can be retried', async () => {
    const mgr = LicenseManager.getInstance();
    await mgr.activate('purchased-key');
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
    expect((await mgr.deactivate()).success).toBe(false);
    expect(mgr.isPro()).toBe(true);
    expect((await mgr.deactivate()).success).toBe(true);
    expect(mgr.isPro()).toBe(false);
  });

  it.each([
    { activated: true },
    { activated: true, instance: { id: 'id' }, license_key: { status: 'disabled' } },
    { activated: true, instance: { id: 'id' }, license_key: { status: 'active', expires_at: '2020-01-01' } },
  ])('rejects incomplete or invalid entitlement responses: %j', async response => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => response } as Response);
    const mgr = LicenseManager.getInstance();
    expect((await mgr.activate('purchased-key')).success).toBe(false);
    expect(mgr.isPro()).toBe(false);
  });

  it('rejects forged localStorage entitlement without valid integrity digest and masks key', async () => {
    vi.resetModules();
    localStorage.setItem('inkova_license_data', JSON.stringify({
      isPro: true,
      licenseKey: 'FORGED-KEY-1234',
      instanceId: 'fake-inst'
    }));
    const { LicenseManager: FreshLM } = await import('./licenseManager');
    const fresh = FreshLM.getInstance();
    expect(fresh.isPro()).toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ activated: true, deactivated: true, instance: { id: 'inst-1' }, license_key: { status: 'active', expires_at: null } })
    }));
    await fresh.activate('ABCD-1234-5678-WXYZ');
    expect(fresh.getMaskedLicenseKey()).toMatch(/^ABCD-\*+-WXYZ$/);
  });

  it('resets local license cleanly when server returns 404 already-deactivated', async () => {
    const mgr = LicenseManager.getInstance();
    await mgr.activate('purchased-key');
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Instance not found' })
    } as unknown as Response);
    const res = await mgr.deactivate();
    expect(res.success).toBe(true);
    expect(mgr.isPro()).toBe(false);
  });

  it('syncWithNative reconciles browser storage with Rust entitlement state', async () => {
    const mgr = LicenseManager.getInstance();
    (window as any).__TAURI_INTERNALS__ = {};
    const { invoke } = await import('@tauri-apps/api/core');
    const invokeMock = vi.mocked(invoke);
    try {
      invokeMock.mockResolvedValueOnce(true);
      const result = await mgr.syncWithNative();
      expect(result).toBe(false);
      expect(invokeMock).toHaveBeenCalledWith('get_license_entitlement');
    } finally {
      delete (window as any).__TAURI_INTERNALS__;
    }
  });

});

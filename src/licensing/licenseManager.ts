import { INKOVA_LICENSING_CONFIG } from './config';

export interface LicenseData {
  isPro: boolean;
  licenseKey: string | null;
  instanceId: string | null;
  userEmail: string | null;
  userName: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
}

const STORAGE_KEY = 'inkova_license_data';
const INSTANCE_NAME_KEY = 'inkova_device_instance_id';

export class LicenseManager {
  private static instance: LicenseManager | null = null;
  private state: LicenseData = {
    isPro: false,
    licenseKey: null,
    instanceId: null,
    userEmail: null,
    userName: null,
    activatedAt: null,
    expiresAt: null
  };

  private constructor() {
    this.loadFromStorage();
  }

  public static getInstance(): LicenseManager {
    if (!LicenseManager.instance) {
      LicenseManager.instance = new LicenseManager();
    }
    return LicenseManager.instance;
  }

  private computeIntegrity(data: LicenseData): string {
    const payload = `inkova-lic-v1:${data.isPro ? 1 : 0}:${data.licenseKey ?? ''}:${data.instanceId ?? ''}:${data.expiresAt ?? ''}`;
    let hash = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  private syncNativeEntitlement(): void {
    try {
      if (typeof window !== 'undefined' && typeof (window as any).__TAURI_INTERNALS__ !== 'undefined') {
        const expMs = this.state.expiresAt ? Date.parse(this.state.expiresAt) : NaN;
        const expiresAtSecs = Number.isFinite(expMs) ? Math.floor(expMs / 1000) : null;
        void import('@tauri-apps/api/core')
          .then(({ invoke }) => invoke('set_license_entitlement', {
            active: this.isPro(),
            expiresAtSecs,
            instanceId: this.state.instanceId
          }))
          .catch(() => {});
      }
    } catch {}
  }

  public async syncWithNative(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof (window as any).__TAURI_INTERNALS__ === 'undefined') {
      return this.isPro();
    }
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const nativePro = await invoke<boolean>('get_license_entitlement');
      if (this.isPro() && !nativePro) {
        this.syncNativeEntitlement();
      } else if (!this.isPro() && nativePro) {
        await invoke('set_license_entitlement', { active: false, expiresAtSecs: null, instanceId: null });
      }
      return this.isPro();
    } catch {
      return this.isPro();
    }
  }

  private loadFromStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const candidate: LicenseData = {
              ...this.state,
              isPro: parsed.isPro === true,
              licenseKey: typeof parsed.licenseKey === 'string' ? parsed.licenseKey : null,
              instanceId: typeof parsed.instanceId === 'string' ? parsed.instanceId : null,
              userEmail: null,
              userName: null,
              activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : null,
              expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null
            };
            if (typeof parsed.integrity !== 'string' || parsed.integrity !== this.computeIntegrity(candidate)) {
              localStorage.removeItem(STORAGE_KEY);
              return;
            }
            this.state = candidate;
          }
        }
      }
    } catch (e) {
      console.warn('LicenseManager: Failed to read from localStorage:', e);
    }
  }

  private saveToStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const persisted = {
          ...this.state,
          userEmail: null,
          userName: null,
          integrity: this.computeIntegrity(this.state)
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      }
    } catch (e) {
      console.warn('LicenseManager: Failed to save to localStorage:', e);
    }
    this.syncNativeEntitlement();
  }

  public getState(): LicenseData {
    return { ...this.state };
  }

  public getMaskedLicenseKey(): string | null {
    const k = this.state.licenseKey;
    if (!k) return null;
    if (k.length <= 8) return '****';
    return `${k.slice(0, 4)}-${'*'.repeat(Math.max(4, k.length - 8))}-${k.slice(-4)}`;
  }

  public isPro(): boolean {
    const expiry = this.state.expiresAt;
    if (expiry && (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= Date.now())) {
      this.reset();
      return false;
    }
    return this.state.isPro === true && !!this.state.licenseKey && !!this.state.instanceId
      && !['INKOVA-PRO-DEMO', 'DEMO-PRO-TEST-KEY'].includes(this.state.licenseKey.toUpperCase());
  }

  public isToolLocked(toolId: string): boolean {
    if (this.isPro()) return false;
    return INKOVA_LICENSING_CONFIG.proTools.includes(toolId);
  }

  public getProTools(): string[] {
    return [...INKOVA_LICENSING_CONFIG.proTools];
  }

  public getDeviceInstanceName(): string {
    if (typeof localStorage === 'undefined') return 'Windows PC';
    try {
      let id = localStorage.getItem(INSTANCE_NAME_KEY);
      if (!id) {
        id = `Inkova-PC-${crypto.randomUUID()}`;
        localStorage.setItem(INSTANCE_NAME_KEY, id);
      }
      return id;
    } catch {
      return 'Inkova PC';
    }
  }

  public async activate(rawKey: string): Promise<{ success: boolean; message: string }> {
    const key = rawKey.trim();
    if (!key || ['INKOVA-PRO-DEMO', 'DEMO-PRO-TEST-KEY'].includes(key.toUpperCase())) {
      return { success: false, message: 'Please enter a valid license key.' };
    }

    try {
      const instanceName = this.getDeviceInstanceName();
      const body = new URLSearchParams();
      body.append('license_key', key);
      body.append('instance_name', instanceName);

      const res = await fetch(`${INKOVA_LICENSING_CONFIG.apiBaseUrl}/activate`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        signal: AbortSignal.timeout(15000),
        body: body.toString()
      });

      const contentType = res.headers?.get?.('content-type');
      if (contentType && !contentType.toLowerCase().includes('application/json')) {
        return { success: false, message: 'Unexpected response from license server. Please try again.' };
      }

      const data = await res.json();

      if (!res.ok || data.error) {
        const errorMsg = typeof data.error === 'string' ? data.error : (typeof data.message === 'string' ? data.message : 'License activation failed. Please check your key.');
        return { success: false, message: errorMsg };
      }

      const expectedStoreId = Number((import.meta as any).env?.VITE_LS_STORE_ID);
      const expectedProductId = Number((import.meta as any).env?.VITE_LS_PRODUCT_ID);
      if (Number.isFinite(expectedStoreId) && expectedStoreId > 0 && data.meta?.store_id !== expectedStoreId) {
        return { success: false, message: 'License key is not valid for Inkova Pro.' };
      }
      if (Number.isFinite(expectedProductId) && expectedProductId > 0 && data.meta?.product_id !== expectedProductId) {
        return { success: false, message: 'License key is not valid for this product.' };
      }

      if (data.activated === true && typeof data.instance?.id === 'string' && data.instance.id
        && data.license_key?.status === 'active'
        && (!data.license_key.expires_at || Date.parse(data.license_key.expires_at) > Date.now())) {
        this.state = {
          isPro: true,
          licenseKey: key,
          instanceId: data.instance?.id || null,
          userEmail: null,
          userName: null,
          activatedAt: new Date().toISOString(),
          expiresAt: data.license_key?.expires_at || null
        };
        this.saveToStorage();
        return { success: true, message: 'Inkova Pro activated successfully! Welcome aboard.' };
      } else {
        return { success: false, message: data.message || 'License key could not be activated.' };
      }
    } catch {
      return {
        success: false,
        message: 'Unable to contact license server. Check your internet connection.'
      };
    }
  }

  public async deactivate(): Promise<{ success: boolean; message: string }> {
    if (!this.state.licenseKey) {
      return { success: false, message: 'No active license to deactivate.' };
    }

    if (!this.state.instanceId) {
      return { success: false, message: 'Activation details are missing. Contact support to release this device.' };
    }

    try {
      if (this.state.instanceId) {
        const body = new URLSearchParams();
        body.append('license_key', this.state.licenseKey);
        body.append('instance_id', this.state.instanceId);

        const response = await fetch(`${INKOVA_LICENSING_CONFIG.apiBaseUrl}/deactivate`, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          signal: AbortSignal.timeout(15000),
          body: body.toString()
        });
        const data = await response.json();
        const errText = String(data?.error || data?.message || '').toLowerCase();
        const alreadyReleased = response.status === 404 || errText.includes('not found') || errText.includes('already deactivated');
        if ((!response.ok || data.deactivated !== true) && !alreadyReleased) {
          return { success: false, message: 'Could not release this device. Your license has been kept; please retry.' };
        }
      }
    } catch {
      return { success: false, message: 'Unable to contact the license server. Your license has been kept; please retry.' };
    }

    this.reset();
    return { success: true, message: 'License deactivated on this device.' };
  }

  public reset(): void {
    this.state = {
      isPro: false,
      licenseKey: null,
      instanceId: null,
      userEmail: null,
      userName: null,
      activatedAt: null,
      expiresAt: null
    };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {}
    this.syncNativeEntitlement();
  }
}

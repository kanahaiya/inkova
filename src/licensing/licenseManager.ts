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

  private loadFromStorage(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            this.state = {
              ...this.state,
              isPro: parsed.isPro === true,
              licenseKey: typeof parsed.licenseKey === 'string' ? parsed.licenseKey : null,
              instanceId: typeof parsed.instanceId === 'string' ? parsed.instanceId : null,
              userEmail: typeof parsed.userEmail === 'string' ? parsed.userEmail : null,
              userName: typeof parsed.userName === 'string' ? parsed.userName : null,
              activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : null,
              expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null
            };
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
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch (e) {
      console.warn('LicenseManager: Failed to save to localStorage:', e);
    }
  }

  public getState(): LicenseData {
    return { ...this.state };
  }

  public isPro(): boolean {
    const expiry = this.state.expiresAt;
    return this.state.isPro === true && !!this.state.licenseKey && !!this.state.instanceId
      && !['INKOVA-PRO-DEMO', 'DEMO-PRO-TEST-KEY'].includes(this.state.licenseKey.toUpperCase())
      && (!expiry || (Number.isFinite(Date.parse(expiry)) && Date.parse(expiry) > Date.now()));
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

      const data = await res.json();

      if (!res.ok || data.error) {
        const errorMsg = data.error || data.message || 'License activation failed. Please check your key.';
        return { success: false, message: errorMsg };
      }

      if (data.activated === true && typeof data.instance?.id === 'string' && data.instance.id
        && data.license_key?.status === 'active'
        && (!data.license_key.expires_at || Date.parse(data.license_key.expires_at) > Date.now())) {
        this.state = {
          isPro: true,
          licenseKey: key,
          instanceId: data.instance?.id || null,
          userEmail: data.meta?.customer_email || data.meta?.user_email || null,
          userName: data.meta?.customer_name || data.meta?.user_name || null,
          activatedAt: new Date().toISOString(),
          expiresAt: data.license_key?.expires_at || null
        };
        this.saveToStorage();
        return { success: true, message: 'Inkova Pro activated successfully! Welcome aboard.' };
      } else {
        return { success: false, message: data.message || 'License key could not be activated.' };
      }
    } catch (err: any) {
      return {
        success: false,
        message: `Connection error: ${err.message || 'Unable to contact license server. Check your internet connection.'}`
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
        if (!response.ok || data.deactivated !== true) {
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
  }
}

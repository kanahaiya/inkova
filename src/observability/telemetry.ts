import { sanitizeDiagnostics } from './sanitize';
declare const __APP_VERSION__: string | undefined;
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.9';
export type LogLevel = 'info' | 'warn' | 'error';
export type LogCategory = 'system' | 'canvas' | 'ui' | 'update' | 'crash' | 'perf';

export interface TelemetryLogEntry {
  level: LogLevel;
  category: LogCategory;
  message: string;
  details?: Record<string, any>;
  timestamp: string;
}

export interface SystemInfo {
  appVersion: string;
  userAgent: string;
  screenResolution: string;
  windowSize: string;
  devicePixelRatio: number;
  hardwareAcceleration: boolean;
  platform: string;
  language: string;
  online: boolean;
}

const STORAGE_LOGS_KEY = 'inkova_diagnostics_logs';
const STORAGE_TELEMETRY_OPTIN_KEY = 'inkova_telemetry_optin';
const MAX_LOG_ENTRIES = 60;

export class DiagnosticsManager {
  private static instance: DiagnosticsManager | null = null;
  private logs: TelemetryLogEntry[] = [];
  private appVersion = APP_VERSION;
  private initialized = false;
  private optIn = true;

  private constructor() {
    this.loadState();
  }

  public static getInstance(): DiagnosticsManager {
    if (!DiagnosticsManager.instance) {
      DiagnosticsManager.instance = new DiagnosticsManager();
    }
    return DiagnosticsManager.instance;
  }

  public init(appVersion: string): void {
    if (this.initialized) return;
    this.initialized = true;
    this.appVersion = appVersion;

    this.setupGlobalHandlers();
    this.log('info', 'system', `Inkova v${appVersion} initialized`, {
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio : 1,
      screen: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown'
    });
  }

  private loadState(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const savedOptIn = localStorage.getItem(STORAGE_TELEMETRY_OPTIN_KEY);
        if (savedOptIn !== null) {
          this.optIn = savedOptIn === 'true';
        }

        const savedLogs = localStorage.getItem(STORAGE_LOGS_KEY);
        if (savedLogs) {
          const parsed = JSON.parse(savedLogs);
          if (Array.isArray(parsed)) {
            this.logs = parsed.filter((entry: unknown): entry is TelemetryLogEntry => {
              if (!entry || typeof entry !== 'object') return false;
              const log = entry as TelemetryLogEntry;
              return ['info', 'warn', 'error'].includes(log.level)
                && ['system', 'canvas', 'ui', 'update', 'crash', 'perf'].includes(log.category)
                && typeof log.message === 'string' && typeof log.timestamp === 'string'
                && Number.isFinite(Date.parse(log.timestamp));
            }).slice(-MAX_LOG_ENTRIES).map(entry => sanitizeDiagnostics(entry) as TelemetryLogEntry);
          }
        }
      }
    } catch (e) {
      console.warn('DiagnosticsManager: Failed to read from localStorage:', e);
    }
  }

  private persistLogs(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(this.logs));
      }
    } catch (e) {
      console.warn('DiagnosticsManager: Failed to save logs to localStorage:', e);
    }
  }

  public setTelemetryOptIn(optIn: boolean): void {
    this.optIn = optIn;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_TELEMETRY_OPTIN_KEY, String(optIn));
      }
    } catch {}
    this.log('info', 'system', `Telemetry opt-in set to ${optIn}`);
  }

  public isTelemetryOptedIn(): boolean {
    return this.optIn;
  }

  public log(
    level: LogLevel,
    category: LogCategory,
    message: string,
    details?: Record<string, any>
  ): void {
    const entry: TelemetryLogEntry = {
      level,
      category,
      message: sanitizeDiagnostics(message) as string,
      details: details ? sanitizeDiagnostics(details) as Record<string, unknown> : undefined,
      timestamp: new Date().toISOString()
    };

    this.logs.push(entry);
    if (this.logs.length > MAX_LOG_ENTRIES) {
      this.logs.shift();
    }
    if (this.optIn) {
      this.persistLogs();
    }

    // Mirror to dev console for local debugging
    if (level === 'error') {
      console.error(`[Inkova:${category}]`, entry.message, entry.details || '');
    } else if (level === 'warn') {
      console.warn(`[Inkova:${category}]`, entry.message, entry.details || '');
    }
  }

  public trackEvent(name: string, metadata?: Record<string, any>): void {
    if (!this.optIn) return;
    this.log('info', 'ui', `Event: ${name}`, metadata);
  }

  public trackError(category: LogCategory, error: Error | string, extra?: Record<string, any>): void {
    const errorDetails: Record<string, any> = {
      ...extra,
      name: typeof error === 'object' ? error.name : 'Error',
      message: typeof error === 'object' ? error.message : String(error),
      stack: typeof error === 'object' ? error.stack : undefined
    };
    this.log('error', category, errorDetails.message, errorDetails);
  }

  public getLogs(): TelemetryLogEntry[] {
    return [...this.logs];
  }

  public clearLogs(): void {
    this.logs = [{
      level: 'info',
      category: 'system',
      message: 'Diagnostics logs cleared by user',
      timestamp: new Date().toISOString()
    }];
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_LOGS_KEY);
      }
    } catch {}
  }

  public getSystemInfo(): SystemInfo {
    const isBrowser = typeof window !== 'undefined';
    let hardwareAcceleration = false;

    if (isBrowser) {
      try {
        const testCanvas = document.createElement('canvas');
        const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
        hardwareAcceleration = !!gl;
      } catch {
        hardwareAcceleration = false;
      }
    }

    const rawUa = isBrowser ? navigator.userAgent : 'Node.js';
    const engineMatch = rawUa.match(/(?:Edg|Chrome|Firefox|Safari)\/\d+/);
    const summarizedUa = engineMatch ? `${navigator.platform || 'Unknown'} (${engineMatch[0]})` : (isBrowser ? (navigator.platform || 'WebView') : 'Node.js');

    return {
      appVersion: this.appVersion,
      userAgent: summarizedUa,
      screenResolution: isBrowser && window.screen ? `${window.screen.width}x${window.screen.height}` : 'unknown',
      windowSize: isBrowser ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
      devicePixelRatio: isBrowser ? (window.devicePixelRatio || 1) : 1,
      hardwareAcceleration,
      platform: isBrowser ? (navigator.platform || 'Unknown') : 'Unknown',
      language: isBrowser ? (navigator.language || 'en') : 'en',
      online: isBrowser ? navigator.onLine : true
    };
  }

  public exportDiagnostics(): string {
    const sys = this.getSystemInfo();
    const payload = {
      timestamp: new Date().toISOString(),
      system: sys,
      recentLogs: this.logs
    };
    return JSON.stringify(sanitizeDiagnostics(payload), null, 2);
  }

  public async copyDiagnosticsToClipboard(): Promise<boolean> {
    try {
      const dump = this.exportDiagnostics();
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(dump);
        return true;
      }
    } catch (e) {
      console.warn('Failed to copy diagnostics:', e);
    }
    return false;
  }

  private errorHandler: ((event: ErrorEvent) => void) | null = null;
  private rejectionHandler: ((event: PromiseRejectionEvent) => void) | null = null;

  private setupGlobalHandlers(): void {
    if (typeof window === 'undefined') return;

    if (!this.errorHandler) {
      this.errorHandler = (event: ErrorEvent) => {
        this.trackError('crash', event.error || event.message, {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        });
      };
      window.addEventListener('error', this.errorHandler);
    }

    if (!this.rejectionHandler) {
      this.rejectionHandler = (event: PromiseRejectionEvent) => {
        const reason = event.reason;
        this.trackError('crash', reason instanceof Error ? reason : String(reason), {
          type: 'unhandled_promise_rejection'
        });
      };
      window.addEventListener('unhandledrejection', this.rejectionHandler);
    }
  }

  public dispose(): void {
    this.initialized = false;
    if (typeof window !== 'undefined') {
      if (this.errorHandler) {
        window.removeEventListener('error', this.errorHandler);
        this.errorHandler = null;
      }
      if (this.rejectionHandler) {
        window.removeEventListener('unhandledrejection', this.rejectionHandler);
        this.rejectionHandler = null;
      }
    }
  }

  public attachCanvasListeners(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('contextlost', (e) => {
      e.preventDefault();
      this.log('error', 'canvas', 'Canvas 2D graphics context was lost (GPU reset or driver reload)');
    });

    canvas.addEventListener('contextrestored', () => {
      this.log('info', 'canvas', 'Canvas 2D graphics context restored successfully');
    });
  }
}

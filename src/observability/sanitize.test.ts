import { describe, expect, it, vi } from 'vitest';
import { sanitizeDiagnostics } from './sanitize';

describe('diagnostic data recovery', () => {
  it('redacts common secrets and identifiable text recursively', () => {
    const result = JSON.stringify(sanitizeDiagnostics({
      token: 'private-token',
      nested: {
        message: 'Bearer abc password=xyz user@example.com C:\\Users\\Alice\\file /home/bob/secret.txt eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
        genericKey: '-----BEGIN PRIVATE KEY-----\nSYNTHETIC_TEST_ONLY\n-----END PRIVATE KEY-----',
        rsaKey: '-----BEGIN RSA PRIVATE KEY-----\nRSA_DATA\n-----END RSA PRIVATE KEY-----'
      }
    }));
    for (const secret of ['private-token', 'abc', 'xyz', 'user@example.com', 'Alice', 'bob', 'SYNTHETIC_TEST_ONLY', 'RSA_DATA']) {
      expect(result).not.toContain(secret);
    }
    expect(result).toContain('redacted');
    expect(result).toContain('[jwt redacted]');
    expect(result).toContain('[private key redacted]');
  });

  it('bounds recursive and large data and remains JSON serializable', () => {
    const cycle: Record<string, unknown> = { number: BigInt(42), text: 'a'.repeat(5000), list: Array(100).fill(1) };
    cycle.self = cycle;
    const result = sanitizeDiagnostics(cycle) as typeof cycle;
    expect(() => JSON.stringify(result)).not.toThrow();
    expect(result.self).toBe('[omitted]');
    expect((result.text as string).length).toBe(4096);
    expect((result.list as unknown[]).length).toBe(60);
  });

  it('discards malformed stored logs while retaining valid sanitized entries', async () => {
    vi.resetModules();
    localStorage.setItem('inkova_diagnostics_logs', JSON.stringify([
      null, 1, {}, { level: 'info', category: 'ui', message: 12, timestamp: 'bad' },
      { level: 'info', category: 'ui', message: 'token=private', timestamp: '2026-11-28T00:00:00Z' }
    ]));
    const { DiagnosticsManager } = await import('./telemetry');
    const manager = DiagnosticsManager.getInstance();
    expect(manager.getLogs()).toHaveLength(1);
    expect(manager.getLogs()[0].message).toBe('token=[redacted]');
    expect(() => JSON.parse(manager.exportDiagnostics())).not.toThrow();
    localStorage.clear();
  });

  it('redacts paths with spaces, cloud/git tokens, extra sensitive keys, and respects opt-out/clearLogs', async () => {
    const synthGh = ['ghp', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].join('_');
    const synthAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const synthStripe = ['sk', 'live', '1234567890abcdefghijklmnop'].join('_');
    const sanitized = sanitizeDiagnostics({
      userName: 'Jane Doe',
      instanceId: 'inst-999',
      private_key: 'abc',
      msg: `C:\\Users\\John Doe\\AppData\\inkova ${synthGh} ${synthAws} ${synthStripe}`
    }) as Record<string, string>;
    expect(sanitized.userName).toBe('[redacted]');
    expect(sanitized.instanceId).toBe('[redacted]');
    expect(sanitized.private_key).toBe('[redacted]');
    expect(sanitized.msg).not.toContain('John Doe');
    expect(sanitized.msg).not.toContain('AKIAIOSFODNN7EXAMPLE');
    expect(sanitized.msg).not.toContain('ghp_');
    expect(sanitized.msg).not.toContain('sk_live_');

    vi.resetModules();
    localStorage.clear();
    const { DiagnosticsManager } = await import('./telemetry');
    const mgr = DiagnosticsManager.getInstance();
    mgr.setTelemetryOptIn(false);
    mgr.clearLogs();
    expect(localStorage.getItem('inkova_diagnostics_logs')).toBeNull();
    mgr.log('info', 'ui', 'should not persist when opted out');
    expect(localStorage.getItem('inkova_diagnostics_logs')).toBeNull();
  });
});

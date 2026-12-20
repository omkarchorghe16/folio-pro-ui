import { ACTIVITY_LABELS, deviceLabel } from './device-label';

describe('deviceLabel', () => {
  it('names the browser and the system', () => {
    expect(deviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36')).toBe(
      'Chrome on macOS',
    );
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/121.0')).toBe('Firefox on Windows');
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0')).toBe('Edge on Windows');
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1')).toBe(
      'Safari on iOS',
    );
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36')).toBe('Chrome on Android');
  });

  it('falls back for unknown or missing text', () => {
    expect(deviceLabel(null)).toBe('Unknown device');
    expect(deviceLabel('curl/8.0')).toBe('curl/8.0');
    expect(deviceLabel('Safari/1.0')).toBe('Safari');
    expect(deviceLabel('X11; Linux')).toBe('Linux');
  });

  it('has a label for every activity event', () => {
    for (const event of [
      'LOGIN_SUCCESS',
      'LOGIN_FAILED',
      'LOGIN_BLOCKED',
      'LOGOUT',
      'SESSION_ENDED',
      'PASSWORD_CHANGED',
      'PASSWORD_CHANGE_FAILED',
      'PROFILE_UPDATED',
    ]) {
      expect(ACTIVITY_LABELS[event]).toBeTruthy();
    }
  });
});

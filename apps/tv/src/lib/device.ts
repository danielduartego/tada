import type { DeviceCredentials } from '@tada/shared';
import { getPref, setPref } from './prefs';

const KEY = 'tada.device';

/** Kept in Capacitor Preferences on Fire TV (survives WebView data resets), localStorage in a browser. */
const load = () => getPref(KEY);
const save = (value: string) => setPref(KEY, value);

const hex = (bytes: number) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export function isCredentials(v: unknown): v is DeviceCredentials {
  const c = v as Partial<DeviceCredentials> | null;
  return (
    typeof c?.deviceId === 'string' &&
    /^[A-Za-z0-9_-]{16,64}$/.test(c.deviceId) &&
    typeof c.deviceSecret === 'string' &&
    /^[0-9a-f]{32,128}$/.test(c.deviceSecret)
  );
}

export function newCredentials(): DeviceCredentials {
  return { deviceId: `tv_${hex(16)}`, deviceSecret: hex(16) };
}

/** This TV's id and secret, generated on first launch and kept from then on. */
export async function deviceCredentials(): Promise<DeviceCredentials> {
  try {
    const stored: unknown = JSON.parse((await load()) ?? 'null');
    if (isCredentials(stored)) return stored;
  } catch {
    // Corrupt value: start over with a new identity.
  }
  const fresh = newCredentials();
  await save(JSON.stringify(fresh));
  return fresh;
}

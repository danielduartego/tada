import { Preferences } from '@capacitor/preferences';
import { isAndroid } from '../platform';

/** Small per-device settings: Capacitor Preferences on Fire TV, localStorage in a browser. */
export async function getPref(key: string): Promise<string | null> {
  if (isAndroid) return (await Preferences.get({ key })).value;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setPref(key: string, value: string): Promise<void> {
  if (isAndroid) return Preferences.set({ key, value });
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: the setting lasts until the app closes.
  }
}

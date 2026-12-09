import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/** True inside the Fire TV (Android) wrapper. */
export const isAndroid = Capacitor.getPlatform() === 'android';

/**
 * Wires the remote's Back button. `handler` returns true if it consumed the press;
 * otherwise the app exits, as Black Pearl does at its root screen.
 */
export function onRemoteBack(handler: () => boolean): () => void {
  if (!isAndroid) return () => {};
  const sub = App.addListener('backButton', () => {
    if (!handler()) void App.exitApp();
  });
  return () => void sub.then((s) => s.remove());
}

import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Fire TV wrapper. Set TADA_TV_URL (e.g. the Hosting URL, or http://<mac-ip>:5173 for
 * live dev) when running `cap sync` to make the WebView load that URL; otherwise the
 * bundled dist/ is used.
 */
const url = process.env.TADA_TV_URL;

const config: CapacitorConfig = {
  appId: 'com.danielduartego.tada',
  appName: 'tada',
  webDir: 'dist',
  // TADA_WEBVIEW_DEBUG=1: chrome://inspect over adb, for reproducing remote bugs on the stick.
  android: { webContentsDebuggingEnabled: process.env.TADA_WEBVIEW_DEBUG === '1' },
  ...(url ? { server: { url, cleartext: url.startsWith('http://') } } : {}),
};

export default config;

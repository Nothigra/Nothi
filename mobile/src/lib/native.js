import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();

export function tap(kind = 'Light') {
  if (isNative) Haptics.impact({ style: ImpactStyle[kind] }).catch(() => {});
  else if (navigator.vibrate) try { navigator.vibrate(kind === 'Heavy' ? 18 : 8); } catch { /* no-op */ }
}

export async function openUrl(url) {
  if (isNative) return Browser.open({ url, toolbarColor: '#030709' });
  const w = window.open(url, '_blank', 'noopener');
  if (!w) window.top.location.href = url;
}

export async function share({ title, url }) {
  try {
    if (isNative) return await Share.share({ title, url, dialogTitle: title });
    if (navigator.share) return await navigator.share({ title, url });
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch { return null; }
}

export function paintStatusBar(theme) {
  if (!isNative) return;
  StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: theme === 'dark' ? '#030709' : '#E4EDF3' }).catch(() => {});
}

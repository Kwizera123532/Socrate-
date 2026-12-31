import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

export function isNativeAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function initializeNativeShell(onBackPress?: () => boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setBackgroundColor({ color: '#000000' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Non-fatal on older WebViews
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Non-fatal
  }

  try {
    CapApp.addListener('backButton', ({ canGoBack }) => {
      if (onBackPress && onBackPress()) {
        return;
      }
      if (canGoBack || window.history.length > 1) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
  } catch {
    // Non-fatal
  }
}

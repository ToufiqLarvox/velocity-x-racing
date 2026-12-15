import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface NativeLifecycleHooks {
  onBackButton: () => void;
  onBackground: () => void;
  onForeground: () => void;
}

export class NativeBridge {
  private static hapticsEnabled = true;
  private static lastCollisionHapticMs = 0;
  private initialized = false;

  public static isNative(): boolean {
    return Capacitor.isNativePlatform();
  }

  public static setHapticsEnabled(enabled: boolean): void {
    NativeBridge.hapticsEnabled = enabled;
  }

  public static async hapticLight(): Promise<void> {
    if (!NativeBridge.isNative() || !NativeBridge.hapticsEnabled) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
      // Ignore if device lacks vibrator
    }
  }

  public static async hapticMedium(): Promise<void> {
    if (!NativeBridge.isNative() || !NativeBridge.hapticsEnabled) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {
      // Ignore
    }
  }

  public static async hapticCollision(intensity: number): Promise<void> {
    if (!NativeBridge.isNative() || !NativeBridge.hapticsEnabled) return;
    const now = performance.now();
    if (now - NativeBridge.lastCollisionHapticMs < 180) return;
    NativeBridge.lastCollisionHapticMs = now;
    try {
      await Haptics.impact({
        style: intensity > 0.55 ? ImpactStyle.Heavy : ImpactStyle.Medium
      });
    } catch {
      // Ignore
    }
  }

  public static async hapticSuccess(): Promise<void> {
    if (!NativeBridge.isNative() || !NativeBridge.hapticsEnabled) return;
    try {
      await Haptics.notification({ type: NotificationType.Success });
    } catch {
      // Ignore
    }
  }

  public static async readPreference(key: string): Promise<string | null> {
    if (!NativeBridge.isNative()) return null;
    try {
      const res = await Preferences.get({ key });
      return res.value ?? null;
    } catch {
      return null;
    }
  }

  public static async writePreference(key: string, value: string): Promise<void> {
    if (!NativeBridge.isNative()) return;
    try {
      await Preferences.set({ key, value });
    } catch {
      // Ignore storage errors safely
    }
  }

  public static async exitApp(): Promise<void> {
    if (!NativeBridge.isNative()) return;
    try {
      await App.exitApp();
    } catch {
      // Ignore
    }
  }

  public async init(hooks: NativeLifecycleHooks): Promise<void> {
    if (this.initialized || !NativeBridge.isNative()) return;
    this.initialized = true;

    await this.applyImmersiveLandscape();

    App.addListener('backButton', () => {
      hooks.onBackButton();
    });

    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void this.applyImmersiveLandscape();
        hooks.onForeground();
      } else {
        hooks.onBackground();
      }
    });
  }

  public async applyImmersiveLandscape(): Promise<void> {
    if (!NativeBridge.isNative()) return;
    try {
      await ScreenOrientation.lock({ orientation: 'landscape' });
    } catch {
      // Ignore if platform restricts lock
    }
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#0B0E14' });
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.hide();
    } catch {
      // Ignore status bar errors on unsupported Android versions
    }
  }

  public async hideSplash(): Promise<void> {
    if (!NativeBridge.isNative()) return;
    try {
      await SplashScreen.hide({ fadeOutDuration: 220 });
    } catch {
      // Ignore
    }
  }
}

import './style.css';
import { GameEngine } from './core/GameEngine';
import { NativeBridge } from './platform/NativeBridge';
import { RenderManager } from './rendering/RenderManager';
import { SaveManager } from './save/SaveManager';
import { UIManager } from './ui/UIManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root');

  if (!canvas || !uiRoot) {
    throw new Error('Required root DOM elements (#game-canvas, #ui-root) are missing.');
  }

  // Register PWA Service Worker only on Web browsers, never inside Capacitor Native WebView
  if (!NativeBridge.isNative() && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore registration issues in unsupported private browsing contexts
      });
    });
  }

  if (!RenderManager.isWebGLAvailable()) {
    uiRoot.innerHTML = `
      <div class="screen modal-overlay">
        <div class="panel" style="max-width:440px;text-align:center;display:flex;flex-direction:column;gap:12px;">
          <div class="brand-title" style="font-size:1.6rem;">WEBGL <span class="accent-red">UNAVAILABLE</span></div>
          <p style="color:var(--text-muted);font-size:0.9rem;">
            Velocity X requires WebGL graphics acceleration. Please enable hardware acceleration or use a WebGL-capable Android System WebView (Android 8.0+).
          </p>
        </div>
      </div>
    `;
    return;
  }

  const saveManager = new SaveManager();
  await saveManager.hydrateFromNative();

  const nativeBridge = new NativeBridge();
  let uiManager!: UIManager;

  const engine = new GameEngine(canvas, saveManager, {
    onTelemetry: (racers, extras) => {
      uiManager?.updateTelemetry(racers, extras);
    },
    onRaceFinish: (summary) => {
      uiManager?.showResults(summary);
    },
    onPauseRequested: () => {
      if (uiManager.getCurrentScreen() === 'hud') {
        uiManager.pauseGame();
      } else if (uiManager.getCurrentScreen() === 'pause') {
        uiManager.resumeGame();
      }
    }
  });

  uiManager = new UIManager(uiRoot, engine, saveManager);
  engine.renderManager.setOnContextLossChange((lost) => {
    uiManager.showContextLost(lost);
    if (lost && uiManager.getCurrentScreen() === 'hud') {
      uiManager.pauseGame();
    }
  });

  await nativeBridge.init({
    onBackButton: () => uiManager.handleBackNavigation(),
    onBackground: () => engine.setAppActive(false),
    onForeground: () => engine.setAppActive(true)
  });

  uiManager.showLoading(30, 'Initializing Rapier3D Physics Engine...');

  try {
    await engine.initPhysics();
    uiManager.showLoading(95, 'Preparing 3D Garage Showroom...');
    engine.startLoop();
    uiManager.showScreen('menu');
    await nativeBridge.hideSplash();
  } catch (err) {
    await nativeBridge.hideSplash();
    const msg = err instanceof Error ? err.message : 'Failed to initialize game engine.';
    uiRoot.innerHTML = `
      <div class="screen modal-overlay">
        <div class="panel" style="max-width:460px;text-align:center;display:flex;flex-direction:column;gap:12px;">
          <div class="brand-title" style="font-size:1.5rem;">INITIALIZATION <span class="accent-red">ERROR</span></div>
          <p style="color:var(--text-muted);font-size:0.9rem;">${msg}</p>
        </div>
      </div>
    `;
  }
}

void bootstrap();

import { GameEngine } from '../core/GameEngine';
import {
  CARS,
  MAX_UPGRADE_LEVEL,
  PAINT_PRESETS,
  UPGRADE_COSTS,
  WHEEL_STYLES,
  getCarSpec,
  getEffectiveCarStats
} from '../data/cars';
import { TRACKS, getTrackSpec } from '../data/tracks';
import { NativeBridge } from '../platform/NativeBridge';
import { SaveManager } from '../save/SaveManager';
import {
  Difficulty,
  GameMode,
  RaceResultSummary,
  RacerTelemetry,
  ScreenId,
  TrackId,
  WheelStyle
} from '../types/game';
import { MinimapRenderer } from './MinimapRenderer';
import { TouchControls } from './TouchControls';

export function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function formatOrdinal(pos: number): string {
  if (pos === 1) return '1ST';
  if (pos === 2) return '2ND';
  if (pos === 3) return '3RD';
  return `${pos}TH`;
}

export class UIManager {
  private currentScreen: ScreenId = 'loading';
  private selectedMode: GameMode = 'circuit';
  private selectedTrack: TrackId = 'neon-city';
  private selectedDifficulty: Difficulty = 'medium';
  private previewCarId: string;
  private lastResults: RaceResultSummary | null = null;
  private orientationDismissed = false;

  private readonly screenHost: HTMLElement;
  private minimap: MinimapRenderer | null = null;
  private touchControls: TouchControls;

  // Live HUD element refs
  private hudEls: {
    posVal?: HTMLElement;
    lapVal?: HTMLElement;
    timerVal?: HTMLElement;
    bestLapVal?: HTMLElement;
    speedVal?: HTMLElement;
    gearVal?: HTMLElement;
    rpmFill?: HTMLElement;
    rpmArc?: SVGPathElement;
    nitroFill?: HTMLElement;
    dmgFill?: HTMLElement;
    fpsVal?: HTMLElement;
    countdownVal?: HTMLElement;
    wrongWayVal?: HTMLElement;
    toastVal?: HTMLElement;
    vignette?: HTMLElement;
    endlessFinishBtn?: HTMLElement;
  } = {};

  private toastClearTimer: number | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly engine: GameEngine,
    private readonly saveManager: SaveManager
  ) {
    this.previewCarId = saveManager.getData().selectedCarId;
    this.uiRoot.innerHTML = '';
    this.screenHost = document.createElement('div');
    this.screenHost.className = 'screen-host';
    this.uiRoot.appendChild(this.screenHost);

    this.touchControls = new TouchControls(this.uiRoot, engine.inputManager, {
      onCamera: () => engine.cycleCamera(),
      onPause: () => this.pauseGame(),
      onReset: () => engine.resetPlayerCar(),
      onInteract: () => {
        engine.audioManager.unlock();
        void NativeBridge.hapticLight();
      }
    });
    this.touchControls.setSensitivity(saveManager.getData().settings.touchSensitivity);
  }

  public showContextLost(lost: boolean): void {
    const existing = this.uiRoot.querySelector('#webgl-lost-overlay');
    if (!lost) {
      existing?.remove();
      return;
    }
    if (existing) return;
    const overlay = document.createElement('div');
    overlay.id = 'webgl-lost-overlay';
    overlay.className = 'screen modal-overlay';
    overlay.innerHTML = `
      <div class="panel" style="width:min(420px,90vw);text-align:center;display:flex;flex-direction:column;gap:12px;">
        <div class="brand-title" style="font-size:1.5rem;">GRAPHICS <span class="accent-cyan">RESTORING</span></div>
        <p style="color:var(--text-muted);font-size:0.9rem;">WebGL graphics context was interrupted by the system. Restoring rendering pipeline...</p>
      </div>
    `;
    this.uiRoot.appendChild(overlay);
  }

  public handleBackNavigation(): void {
    if (this.currentScreen === 'hud') {
      this.pauseGame();
      return;
    }
    if (this.currentScreen === 'pause') {
      const modal = this.screenHost.querySelector('.modal-overlay');
      modal?.remove();
      this.resumeGame();
      return;
    }
    if (this.currentScreen === 'customize') {
      this.showScreen('garage');
      return;
    }
    if (this.currentScreen === 'difficulty') {
      this.showScreen('track-select');
      return;
    }
    if (this.currentScreen === 'track-select') {
      this.showScreen('mode-select');
      return;
    }
    if (
      this.currentScreen === 'mode-select' ||
      this.currentScreen === 'garage' ||
      this.currentScreen === 'leaderboard' ||
      this.currentScreen === 'settings' ||
      this.currentScreen === 'how-to-play' ||
      this.currentScreen === 'android-download' ||
      this.currentScreen === 'results'
    ) {
      this.showScreen('menu');
      return;
    }
    if (this.currentScreen === 'menu') {
      this.showExitConfirmation();
    }
  }

  private showExitConfirmation(): void {
    const existing = this.screenHost.querySelector('#exit-confirm-modal');
    if (existing) {
      existing.remove();
      return;
    }
    const modal = document.createElement('div');
    modal.id = 'exit-confirm-modal';
    modal.className = 'screen modal-overlay';
    modal.innerHTML = `
      <div class="panel" style="width:min(360px,90vw);text-align:center;display:flex;flex-direction:column;gap:12px;">
        <div class="brand-title" style="font-size:1.45rem;">EXIT <span class="accent-red">VELOCITY X?</span></div>
        <p style="color:var(--text-muted);font-size:0.86rem;">Are you sure you want to close Velocity X Racing?</p>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn" id="exit-cancel-btn">Stay</button>
          <button type="button" class="btn btn-danger" id="exit-confirm-btn">Exit Game</button>
        </div>
      </div>
    `;
    this.screenHost.appendChild(modal);
    modal.querySelector('#exit-cancel-btn')?.addEventListener('click', () => modal.remove());
    modal.querySelector('#exit-confirm-btn')?.addEventListener('click', () => {
      void NativeBridge.exitApp();
    });
  }

  public showLoading(progressPct: number, statusText: string): void {
    this.currentScreen = 'loading';
    this.touchControls.setVisible(false);
    this.screenHost.innerHTML = `
      <div class="screen modal-overlay" data-screen="loading">
        <div class="panel loading-box">
          <div class="brand-title">VELOCITY <span class="accent-cyan">X</span></div>
          <div class="subtitle">${statusText}</div>
          <div class="loading-track">
            <div class="loading-fill" style="width:${Math.min(100, progressPct)}%"></div>
          </div>
        </div>
      </div>
    `;
  }

  public showScreen(screen: ScreenId): void {
    this.currentScreen = screen;

    if (screen !== 'hud') {
      this.touchControls.setVisible(false);
    }

    if (screen === 'menu') {
      this.engine.enterShowroom(this.saveManager.getData().selectedCarId);
      this.renderMenu();
    } else if (screen === 'mode-select') {
      this.renderModeSelect();
    } else if (screen === 'track-select') {
      this.renderTrackSelect();
    } else if (screen === 'difficulty') {
      this.renderDifficultySelect();
    } else if (screen === 'garage') {
      this.previewCarId = this.saveManager.getData().selectedCarId;
      this.engine.enterShowroom(this.previewCarId);
      this.renderGarage();
    } else if (screen === 'customize') {
      this.engine.enterShowroom(this.previewCarId);
      this.renderCustomize();
    } else if (screen === 'hud') {
      this.renderHud();
    } else if (screen === 'pause') {
      this.renderPauseOverlay();
    } else if (screen === 'results') {
      this.renderResults();
    } else if (screen === 'leaderboard') {
      this.renderLeaderboard();
    } else if (screen === 'settings') {
      this.renderSettings();
    } else if (screen === 'how-to-play') {
      this.renderHowToPlay();
    } else if (screen === 'android-download') {
      this.renderAndroidDownload();
    }
  }

  public getCurrentScreen(): ScreenId {
    return this.currentScreen;
  }

  public pauseGame(): void {
    if (this.currentScreen !== 'hud') return;
    this.engine.setPaused(true);
    this.showScreen('pause');
  }

  public resumeGame(): void {
    if (this.currentScreen !== 'pause') return;
    this.engine.setPaused(false);
    this.showScreen('hud');
  }

  public showResults(summary: RaceResultSummary): void {
    this.lastResults = summary;
    this.showScreen('results');
  }

  private async launchSelectedRace(): Promise<void> {
    this.engine.audioManager.unlock();
    this.engine.audioManager.playClick();
    this.showLoading(75, 'Generating Circuit & Physics...');
    await this.engine.startRace(this.selectedMode, this.selectedTrack, this.selectedDifficulty);
    this.showScreen('hud');
  }

  private renderMenu(): void {
    const save = this.saveManager.getData();
    const car = getCarSpec(save.selectedCarId);
    this.screenHost.innerHTML = `
      <div class="screen" data-screen="menu">
        <div class="top-bar">
          <div>
            <div class="brand-title">VELOCITY <span class="accent-cyan">X</span> <span class="accent-red">ULTIMATE</span></div>
            <div class="subtitle">Arcade 3D Racing Championship</div>
          </div>
          <div class="credits-pill" data-testid="credits-display">⚡ ${save.credits.toLocaleString()} CR</div>
        </div>

        <div class="menu-body">
          <div class="menu-nav">
            <button type="button" class="btn btn-primary" data-action="quick-race">Start Race</button>
            <button type="button" class="btn" data-action="modes">Game Modes</button>
            <button type="button" class="btn" data-action="garage">Garage & Upgrades</button>
            <button type="button" class="btn" data-action="leaderboard">Leaderboard</button>
            <button type="button" class="btn" data-action="settings">Settings</button>
            <button type="button" class="btn" data-action="howto">How to Play</button>
            ${NativeBridge.isNative() ? '' : '<button type="button" class="btn" data-action="android-download">Get Android App</button>'}
          </div>

          <div class="menu-car-card">
            <div class="tag">ACTIVE VEHICLE</div>
            <h3 style="margin-top:8px;font-size:1.2rem;">${car.name}</h3>
            <p style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">${car.tagline}</p>
            <div style="margin-top:10px;display:flex;gap:8px;">
              <button type="button" class="btn btn-sm" data-action="customize-active">Customize</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindClick('quick-race', () => {
      this.selectedMode = 'circuit';
      void this.launchSelectedRace();
    });
    this.bindClick('modes', () => this.showScreen('mode-select'));
    this.bindClick('garage', () => this.showScreen('garage'));
    this.bindClick('customize-active', () => {
      this.previewCarId = save.selectedCarId;
      this.showScreen('customize');
    });
    this.bindClick('leaderboard', () => this.showScreen('leaderboard'));
    this.bindClick('settings', () => this.showScreen('settings'));
    this.bindClick('howto', () => this.showScreen('how-to-play'));
    this.bindClick('android-download', () => this.showScreen('android-download'));
  }

  private renderModeSelect(): void {
    this.screenHost.innerHTML = `
      <div class="screen" data-screen="mode-select">
        <div class="top-bar">
          <div>
            <div class="brand-title">SELECT <span class="accent-cyan">MODE</span></div>
            <div class="subtitle">Choose your racing discipline</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Back</button>
        </div>

        <div class="card-grid">
          <button type="button" class="select-card" data-mode="circuit">
            <div>
              <span class="tag">3 LAPS • 4 RACERS</span>
              <h3 style="margin-top:8px;">Circuit Racing</h3>
              <p style="margin-top:6px;">Wheel-to-wheel competition against AI rivals across 4 global environments. Earn podium prize credits.</p>
            </div>
            <span class="btn btn-primary btn-sm">Choose Track →</span>
          </button>

          <button type="button" class="select-card" data-mode="timetrial">
            <div>
              <span class="tag">SOLO • GHOST REPLAY</span>
              <h3 style="margin-top:8px;">Time Trial</h3>
              <p style="margin-top:6px;">Pure pace against the clock. Set personal lap records and race your holographic ghost car.</p>
            </div>
            <span class="btn btn-primary btn-sm">Choose Track →</span>
          </button>

          <button type="button" class="select-card" data-mode="endless">
            <div>
              <span class="tag red">TRAFFIC • SURVIVAL</span>
              <h3 style="margin-top:8px;">Endless Highway</h3>
              <p style="margin-top:6px;">Weave through escalating highway traffic at lethal speeds. Score near-miss bonuses and chase high scores.</p>
            </div>
            <span class="btn btn-primary btn-sm">Launch Highway →</span>
          </button>
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);">Best Endless Distance: ${this.saveManager.getData().endlessBestDistance}m • High Score: ${this.saveManager.getData().endlessHighScore}</div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));
    this.uiRoot.querySelectorAll<HTMLElement>('[data-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.audioManager.playClick();
        const mode = el.dataset.mode as GameMode;
        this.selectedMode = mode;
        if (mode === 'endless') {
          void this.launchSelectedRace();
        } else {
          this.showScreen('track-select');
        }
      });
    });
  }

  private buildTrackPreviewSvg(controlPoints: Array<{ x: number; z: number }>): string {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of controlPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.min(100 / spanX, 56 / spanZ);
    const ox = (120 - spanX * scale) * 0.5;
    const oy = (72 - spanZ * scale) * 0.5;
    const pts = controlPoints
      .map((p) => `${(ox + (p.x - minX) * scale).toFixed(1)},${(oy + (p.z - minZ) * scale).toFixed(1)}`)
      .join(' ');
    return `<svg viewBox="0 0 120 72" width="100%" height="64" style="margin-top:6px;background:rgba(0,0,0,0.28);border-radius:6px;">
      <polygon points="${pts}" fill="none" stroke="#00F0FF" stroke-width="3" stroke-linejoin="round" opacity="0.85"/>
    </svg>`;
  }

  private renderTrackSelect(): void {
    const records = this.saveManager.getData().personalRecords;
    const cards = TRACKS.map((t) => {
      const rec = records[t.id];
      return `
        <button type="button" class="select-card ${this.selectedTrack === t.id ? 'selected' : ''}" data-track="${t.id}">
          <div>
            <span class="tag">${t.defaultLighting.toUpperCase()} • ${t.laps} LAPS</span>
            <h3 style="margin-top:8px;">${t.name}</h3>
            ${this.buildTrackPreviewSvg(t.controlPoints)}
            <p style="margin-top:6px;">${t.subtitle}</p>
          </div>
          <div style="font-size:0.78rem;color:var(--text-muted);display:flex;justify-content:space-between;">
            <span>Best Lap: ${formatTimeMs(rec.bestLapMs)}</span>
            <span style="color:var(--gold);">+${t.rewardBase} CR</span>
          </div>
        </button>
      `;
    }).join('');

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="track-select">
        <div class="top-bar">
          <div>
            <div class="brand-title">SELECT <span class="accent-cyan">CIRCUIT</span></div>
            <div class="subtitle">Mode: ${this.selectedMode.toUpperCase()}</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Back</button>
        </div>
        <div class="card-grid">${cards}</div>
        <div></div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('mode-select'));
    this.uiRoot.querySelectorAll<HTMLElement>('[data-track]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.audioManager.playClick();
        this.selectedTrack = el.dataset.track as TrackId;
        if (this.selectedMode === 'timetrial') {
          void this.launchSelectedRace();
        } else {
          this.showScreen('difficulty');
        }
      });
    });
  }

  private renderDifficultySelect(): void {
    const track = getTrackSpec(this.selectedTrack);
    const diffs: Array<{ id: Difficulty; label: string; desc: string; mult: string }> = [
      { id: 'easy', label: 'Easy', desc: 'Forgiving AI pace and smooth corner speeds.', mult: '0.9x Rewards' },
      { id: 'medium', label: 'Medium', desc: 'Competitive rivals that brake for hairpins and overtake.', mult: '1.1x Rewards' },
      { id: 'hard', label: 'Hard', desc: 'Aggressive pro drivers pushing apex speed and nitro.', mult: '1.35x Rewards' }
    ];

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="difficulty">
        <div class="top-bar">
          <div>
            <div class="brand-title">RACE <span class="accent-red">DIFFICULTY</span></div>
            <div class="subtitle">${track.name} • ${track.laps} Laps</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Back</button>
        </div>

        <div class="card-grid">
          ${diffs
            .map(
              (d) => `
            <button type="button" class="select-card ${this.selectedDifficulty === d.id ? 'selected' : ''}" data-diff="${d.id}">
              <div>
                <span class="tag ${d.id === 'hard' ? 'red' : ''}">${d.mult}</span>
                <h3 style="margin-top:8px;">${d.label}</h3>
                <p style="margin-top:6px;">${d.desc}</p>
              </div>
              <span class="btn btn-primary btn-sm">Start Race →</span>
            </button>`
            )
            .join('')}
        </div>
        <div></div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('track-select'));
    this.uiRoot.querySelectorAll<HTMLElement>('[data-diff]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedDifficulty = el.dataset.diff as Difficulty;
        void this.launchSelectedRace();
      });
    });
  }

  private renderGarage(): void {
    const save = this.saveManager.getData();
    const car = getCarSpec(this.previewCarId);
    const custom = this.saveManager.getCarCustomization(car.id);
    const eff = getEffectiveCarStats(car, custom);
    const unlocked = save.unlockedCars.includes(car.id);
    const isSelected = save.selectedCarId === car.id;

    const statBar = (label: string, pct: number, valLabel: string) => `
      <div class="stat-row">
        <div class="stat-row-head"><span>${label}</span><span>${valLabel}</span></div>
        <div class="stat-bar"><div class="stat-bar-fill" style="width:${Math.min(100, pct)}%"></div></div>
      </div>
    `;

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="garage">
        <div class="top-bar">
          <div>
            <div class="brand-title">PRO <span class="accent-cyan">GARAGE</span></div>
            <div class="subtitle">Select, unlock, and tune your fleet</div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;">
            <div class="credits-pill">⚡ ${save.credits.toLocaleString()} CR</div>
            <button type="button" class="btn btn-sm" data-action="back">← Menu</button>
          </div>
        </div>

        <div class="garage-layout">
          <div class="panel garage-sidebar">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${CARS.map(
                (c) => `
                <button type="button" class="btn btn-sm ${c.id === car.id ? 'btn-primary' : ''}" data-pick-car="${c.id}">
                  ${c.name}
                </button>`
              ).join('')}
            </div>

            <div>
              <div class="tag">${car.manufacturer}</div>
              <h2 style="margin-top:6px;">${car.name}</h2>
              <p style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;">${car.tagline}</p>
            </div>

            ${statBar('Top Speed', (eff.maxSpeed / 92) * 100, `${Math.round(eff.maxSpeed * 3.6)} km/h`)}
            ${statBar('Acceleration', (eff.acceleration / 12) * 100, `${eff.acceleration.toFixed(1)}`)}
            ${statBar('Handling', eff.handling * 10, `${eff.handling.toFixed(1)}/10`)}
            ${statBar('Braking', eff.braking * 10, `${eff.braking.toFixed(1)}/10`)}
            ${statBar('Nitro Tank', (eff.nitroCapacity / 195) * 100, `${Math.round(eff.nitroCapacity)}`)}

            <div style="display:flex;gap:8px;margin-top:auto;flex-wrap:wrap;">
              ${
                unlocked
                  ? `
                <button type="button" class="btn btn-primary" style="flex:1;" data-action="select-car" ${isSelected ? 'disabled' : ''}>
                  ${isSelected ? 'Selected' : 'Select Car'}
                </button>
                <button type="button" class="btn" data-action="go-customize">Customize</button>
              `
                  : `
                <button type="button" class="btn btn-primary" style="flex:1;" data-action="unlock-car" ${save.credits < car.cost ? 'disabled' : ''}>
                  Unlock (${car.cost.toLocaleString()} CR)
                </button>
              `
              }
            </div>
          </div>

          <div class="garage-preview-hint" id="garage-drag-area">
            <span class="tag">DRAG TO ROTATE 3D PREVIEW</span>
          </div>
        </div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));
    this.uiRoot.querySelectorAll<HTMLElement>('[data-pick-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audioManager.playClick();
        this.previewCarId = btn.dataset.pickCar!;
        this.engine.refreshShowroomCar(this.previewCarId);
        this.renderGarage();
      });
    });

    this.bindClick('select-car', () => {
      this.engine.audioManager.playClick();
      this.saveManager.selectCar(car.id);
      this.renderGarage();
    });

    this.bindClick('unlock-car', () => {
      if (this.saveManager.unlockCar(car.id)) {
        this.engine.audioManager.playVictory();
        this.renderGarage();
      }
    });

    this.bindClick('go-customize', () => this.showScreen('customize'));
    this.attachShowroomDrag();
  }

  private renderCustomize(): void {
    const save = this.saveManager.getData();
    const car = getCarSpec(this.previewCarId);
    const custom = this.saveManager.getCarCustomization(car.id);

    const upgradeCard = (key: 'engine' | 'handling' | 'nitro', label: string) => {
      const lvl = custom.upgrades[key];
      const maxed = lvl >= MAX_UPGRADE_LEVEL;
      const cost = maxed ? 0 : UPGRADE_COSTS[lvl];
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:rgba(255,255,255,0.04);border-radius:6px;">
          <div>
            <div style="font-weight:700;font-size:0.88rem;">${label} (Lv ${lvl}/${MAX_UPGRADE_LEVEL})</div>
            <div style="font-size:0.74rem;color:var(--text-muted);">${maxed ? 'MAXED' : `Next: ${cost} CR`}</div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-upgrade="${key}" ${maxed || save.credits < cost ? 'disabled' : ''}>
            ${maxed ? 'MAX' : 'Upgrade'}
          </button>
        </div>
      `;
    };

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="customize">
        <div class="top-bar">
          <div>
            <div class="brand-title">CUSTOMIZE <span class="accent-cyan">${car.name}</span></div>
            <div class="subtitle">Paint, Wheels & Performance Tuning</div>
          </div>
          <div style="display:flex;gap:10px;align-items:center;">
            <div class="credits-pill">⚡ ${save.credits.toLocaleString()} CR</div>
            <button type="button" class="btn btn-sm" data-action="back">← Garage</button>
          </div>
        </div>

        <div class="garage-layout">
          <div class="panel garage-sidebar">
            <div>
              <div class="hud-sub" style="margin-bottom:8px;">Paint Finish</div>
              <div class="swatch-grid">
                ${PAINT_PRESETS.map(
                  (p) => `
                  <button type="button" class="swatch ${custom.paintColor.toLowerCase() === p.hex.toLowerCase() ? 'active' : ''}"
                    style="background:${p.hex};" title="${p.name}" data-paint="${p.hex}"></button>`
                ).join('')}
              </div>
            </div>

            <div>
              <div class="hud-sub" style="margin-bottom:8px;">Wheel Rims</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${WHEEL_STYLES.map(
                  (w) => `
                  <button type="button" class="btn btn-sm ${custom.wheelStyle === w.id ? 'btn-primary' : ''}" data-wheel="${w.id}">
                    ${w.name}
                  </button>`
                ).join('')}
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="hud-sub">Performance Upgrades</div>
              ${upgradeCard('engine', 'Engine & Turbo')}
              ${upgradeCard('handling', 'Suspension & Tires')}
              ${upgradeCard('nitro', 'Nitro Injector')}
            </div>
          </div>

          <div class="garage-preview-hint" id="garage-drag-area">
            <span class="tag">DRAG TO ROTATE 3D PREVIEW</span>
          </div>
        </div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('garage'));

    this.uiRoot.querySelectorAll<HTMLElement>('[data-paint]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.audioManager.playClick();
        this.saveManager.updateCarAppearance(car.id, { paintColor: el.dataset.paint! });
        this.engine.refreshShowroomCar(car.id);
        this.renderCustomize();
      });
    });

    this.uiRoot.querySelectorAll<HTMLElement>('[data-wheel]').forEach((el) => {
      el.addEventListener('click', () => {
        this.engine.audioManager.playClick();
        this.saveManager.updateCarAppearance(car.id, { wheelStyle: el.dataset.wheel as WheelStyle });
        this.engine.refreshShowroomCar(car.id);
        this.renderCustomize();
      });
    });

    this.uiRoot.querySelectorAll<HTMLElement>('[data-upgrade]').forEach((el) => {
      el.addEventListener('click', () => {
        const key = el.dataset.upgrade as 'engine' | 'handling' | 'nitro';
        const lvl = custom.upgrades[key];
        const cost = UPGRADE_COSTS[lvl] ?? 0;
        if (this.saveManager.purchaseUpgrade(car.id, key, cost)) {
          this.engine.audioManager.playVictory();
          this.renderCustomize();
        }
      });
    });

    this.attachShowroomDrag();
  }

  private attachShowroomDrag(): void {
    const area = document.getElementById('garage-drag-area');
    if (!area) return;
    let dragging = false;
    let lastX = 0;

    area.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      try {
        area.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
    });
    area.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.engine.rotateShowroom(-dx * 0.01);
    });
    const stopDrag = () => {
      dragging = false;
    };
    area.addEventListener('pointerup', stopDrag);
    area.addEventListener('pointercancel', stopDrag);
  }

  private renderHud(): void {
    const isEndless = this.selectedMode === 'endless';
    const settings = this.saveManager.getData().settings;
    const showTouch = settings.touchControlsAuto ? TouchControls.isTouchDevice() : true;

    this.screenHost.innerHTML = '';
    const hudDiv = document.createElement('div');
    hudDiv.className = `screen hud-screen${showTouch ? ' has-touch' : ''}`;
    hudDiv.dataset.screen = 'hud';
    hudDiv.innerHTML = `
      <div class="nitro-vignette" id="hud-vignette"></div>
      <div class="hud-top">
        <div style="display:flex;gap:10px;align-items:flex-start;">
          <div class="hud-box">
            <div class="hud-sub">${isEndless ? 'SCORE' : 'POS'}</div>
            <div class="hud-pos-val" id="hud-pos">${isEndless ? '0' : '1ST'}</div>
          </div>
          <div class="hud-box">
            <div class="hud-sub">${isEndless ? 'DISTANCE' : 'LAP'}</div>
            <div class="hud-timer" id="hud-lap">${isEndless ? '0 m' : '1 / 3'}</div>
          </div>
          <div class="hud-box">
            <div class="hud-sub">${isEndless ? 'INTEGRITY' : 'TIME'}</div>
            <div class="hud-timer" id="hud-timer">00:00.00</div>
            <div class="hud-sub" id="hud-best-lap">BEST --:--.--</div>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="hud-actions">
            ${isEndless ? '<button type="button" class="btn btn-sm btn-danger" id="hud-finish-endless">Bank Score</button>' : ''}
            ${
              showTouch
                ? ''
                : `<button type="button" class="btn btn-sm" id="hud-cam-btn" title="Change Camera (C)">CAM</button>
            <button type="button" class="btn btn-sm" id="hud-rst-btn" title="Reset Car (R)">RST</button>
            <button type="button" class="btn btn-sm" id="hud-pause-btn" title="Pause (Esc)">❚❚</button>`
            }
          </div>
          <div class="hud-box" style="padding:4px 8px;text-align:center;">
            <div class="hud-sub">FPS</div>
            <div style="font-weight:700;font-size:0.85rem;" id="hud-fps">60</div>
          </div>
          <div class="minimap-wrap">
            <canvas id="hud-minimap" width="150" height="150"></canvas>
          </div>
        </div>
      </div>

      <div class="hud-center-banner">
        <div class="countdown-text hidden" id="hud-countdown">3</div>
        <div class="wrong-way-banner hidden" id="hud-wrong-way">⚠ WRONG WAY</div>
        <div class="toast-text hidden" id="hud-toast"></div>
      </div>

      <div class="hud-bottom">
        <div class="cluster-panel">
          <div class="tach-arc-wrap">
            <svg viewBox="0 0 180 54" class="tach-svg" aria-hidden="true">
              <path d="M 14 48 A 80 80 0 0 1 166 48" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>
              <path id="hud-rpm-arc" d="M 14 48 A 80 80 0 0 1 166 48" fill="none" stroke="url(#rpmGrad)" stroke-width="6" stroke-linecap="round" stroke-dasharray="178" stroke-dashoffset="155"/>
              <defs>
                <linearGradient id="rpmGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#00F0FF"/>
                  <stop offset="72%" stop-color="#FFB800"/>
                  <stop offset="100%" stop-color="#FF2A4B"/>
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div class="speed-row">
            <div>
              <span class="speed-num" id="hud-speed">0</span>
              <span class="hud-sub"> KM/H</span>
            </div>
            <div class="gear-badge" id="hud-gear">1</div>
          </div>
          <div class="hud-sub hud-sub-rpm" style="display:flex;justify-content:space-between;"><span>RPM</span></div>
          <div class="meter-bar meter-bar-rpm"><div class="meter-fill-rpm" id="hud-rpm" style="width:15%"></div></div>
          <div class="hud-sub" style="display:flex;justify-content:space-between;"><span>NITRO</span></div>
          <div class="meter-bar"><div class="meter-fill-nitro" id="hud-nitro" style="width:100%"></div></div>
          <div class="hud-sub" style="display:flex;justify-content:space-between;"><span>INTEGRITY</span></div>
          <div class="meter-bar"><div class="meter-fill-dmg" id="hud-dmg" style="width:100%"></div></div>
        </div>
      </div>

      <div class="orientation-warning ${this.orientationDismissed ? 'dismissed' : ''}" id="orientation-warn">
        <div class="brand-title">ROTATE <span class="accent-cyan">DEVICE</span></div>
        <p style="color:var(--text-muted);max-width:300px;">Landscape orientation is recommended for the best Velocity X racing experience.</p>
        <button type="button" class="btn btn-primary btn-sm" id="dismiss-orient">Continue Anyway</button>
      </div>
    `;

    this.screenHost.appendChild(hudDiv);
    this.touchControls.setVisible(showTouch);

    this.hudEls = {
      posVal: hudDiv.querySelector<HTMLElement>('#hud-pos') ?? undefined,
      lapVal: hudDiv.querySelector<HTMLElement>('#hud-lap') ?? undefined,
      timerVal: hudDiv.querySelector<HTMLElement>('#hud-timer') ?? undefined,
      bestLapVal: hudDiv.querySelector<HTMLElement>('#hud-best-lap') ?? undefined,
      speedVal: hudDiv.querySelector<HTMLElement>('#hud-speed') ?? undefined,
      gearVal: hudDiv.querySelector<HTMLElement>('#hud-gear') ?? undefined,
      rpmFill: hudDiv.querySelector<HTMLElement>('#hud-rpm') ?? undefined,
      rpmArc: hudDiv.querySelector<SVGPathElement>('#hud-rpm-arc') ?? undefined,
      nitroFill: hudDiv.querySelector<HTMLElement>('#hud-nitro') ?? undefined,
      dmgFill: hudDiv.querySelector<HTMLElement>('#hud-dmg') ?? undefined,
      fpsVal: hudDiv.querySelector<HTMLElement>('#hud-fps') ?? undefined,
      countdownVal: hudDiv.querySelector<HTMLElement>('#hud-countdown') ?? undefined,
      wrongWayVal: hudDiv.querySelector<HTMLElement>('#hud-wrong-way') ?? undefined,
      toastVal: hudDiv.querySelector<HTMLElement>('#hud-toast') ?? undefined,
      vignette: hudDiv.querySelector<HTMLElement>('#hud-vignette') ?? undefined
    };

    const mapCanvas = hudDiv.querySelector<HTMLCanvasElement>('#hud-minimap');
    if (mapCanvas) {
      this.minimap = new MinimapRenderer(mapCanvas);
      this.minimap.setTrack(this.engine.getTrackSpline());
    }

    hudDiv.querySelector('#hud-cam-btn')?.addEventListener('click', () => this.engine.cycleCamera());
    hudDiv.querySelector('#hud-rst-btn')?.addEventListener('click', () => this.engine.resetPlayerCar());
    hudDiv.querySelector('#hud-pause-btn')?.addEventListener('click', () => this.pauseGame());
    hudDiv.querySelector('#hud-finish-endless')?.addEventListener('click', () => this.engine.finishEndlessManually());
    hudDiv.querySelector('#dismiss-orient')?.addEventListener('click', () => {
      this.orientationDismissed = true;
      hudDiv.querySelector('#orientation-warn')?.classList.add('dismissed');
    });
  }

  public updateTelemetry(
    racers: RacerTelemetry[],
    extras: {
      fps: number;
      countdownLabel: string | null;
      mode: GameMode;
      distanceMeters: number;
      endlessScore: number;
      isWrongWay?: boolean;
      toast?: string;
    }
  ): void {
    if (this.currentScreen !== 'hud') return;
    const player = racers.find((r) => r.isPlayer);
    if (!player) return;

    if (this.hudEls.fpsVal) this.hudEls.fpsVal.textContent = String(extras.fps);
    if (this.hudEls.speedVal) this.hudEls.speedVal.textContent = String(player.speedKmh);
    if (this.hudEls.gearVal) {
      this.hudEls.gearVal.textContent = player.gear === 0 ? 'R' : String(player.gear);
    }
    const rpmRatio = Math.min(1, Math.max(0, player.rpm / player.maxRpm));
    if (this.hudEls.rpmFill) {
      this.hudEls.rpmFill.style.width = `${(rpmRatio * 100).toFixed(1)}%`;
    }
    if (this.hudEls.rpmArc) {
      this.hudEls.rpmArc.style.strokeDashoffset = (178 * (1 - rpmRatio)).toFixed(1);
    }
    if (this.hudEls.wrongWayVal) {
      this.hudEls.wrongWayVal.classList.toggle('hidden', !extras.isWrongWay);
    }
    if (this.hudEls.nitroFill) {
      const pct = Math.min(100, (player.nitro / Math.max(1, player.maxNitro)) * 100);
      this.hudEls.nitroFill.style.width = `${pct.toFixed(1)}%`;
    }
    if (this.hudEls.dmgFill) {
      const integrity = Math.max(0, 100 - player.damage);
      this.hudEls.dmgFill.style.width = `${integrity}%`;
    }
    if (this.hudEls.vignette) {
      this.hudEls.vignette.classList.toggle('active', player.isNitroActive);
    }

    if (extras.mode === 'endless') {
      if (this.hudEls.posVal) this.hudEls.posVal.textContent = String(extras.endlessScore);
      if (this.hudEls.lapVal) this.hudEls.lapVal.textContent = `${extras.distanceMeters} m`;
      if (this.hudEls.timerVal) this.hudEls.timerVal.textContent = `${player.damage}% DMG`;
      if (this.hudEls.bestLapVal) {
        this.hudEls.bestLapVal.textContent = `BEST ${this.saveManager.getData().endlessHighScore}`;
      }
    } else {
      if (this.hudEls.posVal) {
        this.hudEls.posVal.textContent = `${formatOrdinal(player.position)}/${racers.length}`;
      }
      if (this.hudEls.lapVal) {
        this.hudEls.lapVal.textContent = `${player.lap} / ${player.totalLaps}`;
      }
      if (this.hudEls.timerVal) {
        this.hudEls.timerVal.textContent = formatTimeMs(player.currentLapMs);
      }
      if (this.hudEls.bestLapVal) {
        this.hudEls.bestLapVal.textContent = `BEST ${formatTimeMs(player.bestLapMs)}`;
      }
    }

    if (this.hudEls.countdownVal) {
      if (extras.countdownLabel) {
        this.hudEls.countdownVal.textContent = extras.countdownLabel;
        this.hudEls.countdownVal.classList.remove('hidden');
      } else {
        this.hudEls.countdownVal.classList.add('hidden');
      }
    }

    if (extras.toast && this.hudEls.toastVal) {
      this.hudEls.toastVal.textContent = extras.toast;
      this.hudEls.toastVal.classList.remove('hidden');
      if (this.toastClearTimer !== null) window.clearTimeout(this.toastClearTimer);
      this.toastClearTimer = window.setTimeout(() => {
        this.hudEls.toastVal?.classList.add('hidden');
      }, 1400);
    }

    this.minimap?.render(racers, extras.mode === 'endless');
  }

  private renderPauseOverlay(): void {
    const existingModal = this.screenHost.querySelector('.modal-overlay');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.className = 'screen modal-overlay';
    modal.dataset.screen = 'pause';
    modal.innerHTML = `
      <div class="panel" style="width:min(380px,90vw);display:flex;flex-direction:column;gap:12px;text-align:center;">
        <div class="brand-title" style="font-size:1.8rem;">RACE <span class="accent-cyan">PAUSED</span></div>
        <button type="button" class="btn btn-primary" data-action="resume">Resume</button>
        <button type="button" class="btn" data-action="restart">Restart Race</button>
        <button type="button" class="btn" data-action="cam">Cycle Camera</button>
        <button type="button" class="btn btn-danger" data-action="quit">Quit to Menu</button>
      </div>
    `;
    this.screenHost.appendChild(modal);

    modal.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      modal.remove();
      this.resumeGame();
    });
    modal.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
      modal.remove();
      void this.launchSelectedRace();
    });
    modal.querySelector('[data-action="cam"]')?.addEventListener('click', () => {
      this.engine.cycleCamera();
    });
    modal.querySelector('[data-action="quit"]')?.addEventListener('click', () => {
      modal.remove();
      this.showScreen('menu');
    });
  }

  private renderResults(): void {
    const res = this.lastResults;
    if (!res) {
      this.showScreen('menu');
      return;
    }

    const headline =
      res.mode === 'endless'
        ? `DISTANCE: ${res.distanceMeters} m`
        : res.mode === 'timetrial'
        ? `TIME TRIAL COMPLETE`
        : `${formatOrdinal(res.position)} PLACE`;

    this.screenHost.innerHTML = `
      <div class="screen modal-overlay" data-screen="results">
        <div class="panel" style="width:min(640px,94vw);display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div class="brand-title" style="font-size:1.9rem;"><span class="accent-cyan">${headline}</span></div>
              <div class="subtitle">${res.mode.toUpperCase()} • ${res.trackId.toUpperCase()}</div>
            </div>
            <div class="credits-pill">+${res.creditsEarned} CR</div>
          </div>

          ${res.isNewRecord ? '<div class="tag">★ NEW PERSONAL RECORD ★</div>' : ''}

          ${
            res.mode === 'endless'
              ? `<div style="display:flex;gap:16px;">
                  <div class="hud-box" style="flex:1;"><div class="hud-sub">SCORE</div><div class="hud-pos-val">${res.score}</div></div>
                  <div class="hud-box" style="flex:1;"><div class="hud-sub">DISTANCE</div><div class="hud-pos-val">${res.distanceMeters} m</div></div>
                </div>`
              : `<table class="data-table">
                  <thead><tr><th>Pos</th><th>Driver</th><th>Car</th><th>Best Lap</th><th>Total Time</th></tr></thead>
                  <tbody>
                    ${res.standings
                      .map(
                        (s) => `
                      <tr class="${s.isPlayer ? 'player-row' : ''}">
                        <td>${formatOrdinal(s.position)}</td>
                        <td>${s.name}</td>
                        <td>${s.carName}</td>
                        <td>${formatTimeMs(s.bestLapMs)}</td>
                        <td>${s.timeMs ? formatTimeMs(s.timeMs) : 'Racing'}</td>
                      </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>`
          }

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" data-action="again">Race Again</button>
            <button type="button" class="btn" data-action="garage">Garage</button>
            <button type="button" class="btn" data-action="menu">Main Menu</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('again', () => void this.launchSelectedRace());
    this.bindClick('garage', () => this.showScreen('garage'));
    this.bindClick('menu', () => this.showScreen('menu'));
  }

  private renderLeaderboard(): void {
    const save = this.saveManager.getData();
    const rows =
      save.leaderboard.length === 0
        ? '<tr><td colspan="5" style="color:var(--text-muted);text-align:center;">No races recorded yet. Hit the track!</td></tr>'
        : save.leaderboard
            .slice(0, 15)
            .map(
              (e, idx) => `
          <tr>
            <td>#${idx + 1}</td>
            <td>${e.mode.toUpperCase()}</td>
            <td>${e.trackId.toUpperCase()}</td>
            <td>${e.carName}</td>
            <td>${e.mode === 'endless' ? `${e.distanceMeters ?? 0} m (${e.timeMs} pts)` : formatTimeMs(e.timeMs)}</td>
          </tr>`
            )
            .join('');

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="leaderboard">
        <div class="top-bar">
          <div>
            <div class="brand-title">LOCAL <span class="accent-cyan">LEADERBOARD</span></div>
            <div class="subtitle">Endless High Score: ${save.endlessHighScore} • Best Distance: ${save.endlessBestDistance}m</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Menu</button>
        </div>

        <div class="panel" style="overflow-y:auto;flex:1;margin-top:12px;">
          <table class="data-table">
            <thead><tr><th>Rank</th><th>Mode</th><th>Track</th><th>Car</th><th>Result</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));
  }

  private renderSettings(): void {
    const s = this.saveManager.getData().settings;

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="settings">
        <div class="top-bar">
          <div>
            <div class="brand-title">GAME <span class="accent-cyan">SETTINGS</span></div>
            <div class="subtitle">Audio, Graphics, Camera & Assist Tuning</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Menu</button>
        </div>

        <div class="panel settings-grid" style="margin-top:12px;">
          <div class="setting-item">
            <label><span>Master Volume</span><span>${Math.round(s.masterVolume * 100)}%</span></label>
            <input type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" data-setting="masterVolume" />
          </div>
          <div class="setting-item">
            <label><span>Music Volume</span><span>${Math.round(s.musicVolume * 100)}%</span></label>
            <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-setting="musicVolume" />
          </div>
          <div class="setting-item">
            <label><span>SFX Volume</span><span>${Math.round(s.sfxVolume * 100)}%</span></label>
            <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-setting="sfxVolume" />
          </div>
          <div class="setting-item">
            <label><span>Traction Assist</span><span>${Math.round(s.tractionAssist * 100)}%</span></label>
            <input type="range" min="0.3" max="1" step="0.05" value="${s.tractionAssist}" data-setting="tractionAssist" />
          </div>
          <div class="setting-item">
            <label><span>Touch Steering Sensitivity</span><span>${Math.round(s.touchSensitivity * 100)}%</span></label>
            <input type="range" min="0.6" max="1.4" step="0.05" value="${s.touchSensitivity}" data-setting="touchSensitivity" />
          </div>
          <div class="setting-item">
            <label><span>Graphics Quality</span></label>
            <select data-setting="quality">
              <option value="auto" ${s.quality === 'auto' ? 'selected' : ''}>Auto (Adaptive FPS)</option>
              <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (Mobile Max FPS)</option>
              <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="high" ${s.quality === 'high' ? 'selected' : ''}>High</option>
            </select>
          </div>
          <div class="setting-item">
            <label><span>Time of Day</span></label>
            <select data-setting="lighting">
              <option value="track-default" ${s.lighting === 'track-default' ? 'selected' : ''}>Track Default</option>
              <option value="day" ${s.lighting === 'day' ? 'selected' : ''}>Daylight</option>
              <option value="night" ${s.lighting === 'night' ? 'selected' : ''}>Night</option>
            </select>
          </div>
          <div class="setting-item">
            <label><span>Preferred Camera</span></label>
            <select data-setting="preferredCamera">
              <option value="chase" ${s.preferredCamera === 'chase' ? 'selected' : ''}>Third-Person Chase</option>
              <option value="close" ${s.preferredCamera === 'close' ? 'selected' : ''}>Close Chase</option>
              <option value="hood" ${s.preferredCamera === 'hood' ? 'selected' : ''}>Hood Camera</option>
              <option value="cinematic" ${s.preferredCamera === 'cinematic' ? 'selected' : ''}>Cinematic Orbit</option>
            </select>
          </div>
          <div class="setting-item">
            <label><span>Effects & Toggles</span></label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${s.bloomEnabled ? 'btn-primary' : ''}" data-toggle="bloomEnabled">Bloom: ${s.bloomEnabled ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${s.rainEnabled ? 'btn-primary' : ''}" data-toggle="rainEnabled">Rain: ${s.rainEnabled ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${s.cameraShake ? 'btn-primary' : ''}" data-toggle="cameraShake">Shake: ${s.cameraShake ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${s.cameraFovEffects ? 'btn-primary' : ''}" data-toggle="cameraFovEffects">Speed FOV: ${s.cameraFovEffects ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${!s.touchControlsAuto ? 'btn-primary' : ''}" data-toggle="touchControlsAuto">Touch UI: ${s.touchControlsAuto ? 'AUTO' : 'ALWAYS ON'}</button>
              <button type="button" class="btn btn-sm ${s.hapticsEnabled ? 'btn-primary' : ''}" data-toggle="hapticsEnabled">Haptics: ${s.hapticsEnabled ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${s.batterySaver ? 'btn-primary' : ''}" data-toggle="batterySaver">Battery Saver: ${s.batterySaver ? 'ON' : 'OFF'}</button>
              <button type="button" class="btn btn-sm ${s.fpsCap30 ? 'btn-primary' : ''}" data-toggle="fpsCap30">30 FPS Cap: ${s.fpsCap30 ? 'ON' : 'OFF'}</button>
            </div>
          </div>
          <div class="setting-item">
            <label><span>Save Management</span></label>
            <button type="button" class="btn btn-sm btn-danger" data-action="reset-save">Reset All Progress</button>
          </div>
        </div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));

    this.uiRoot.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-setting]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.setting!;
        const val = input instanceof HTMLInputElement ? parseFloat(input.value) : input.value;
        this.saveManager.updateSettings({ [key]: val });
        if (key === 'touchSensitivity' && typeof val === 'number') {
          this.touchControls.setSensitivity(val);
        }
        this.engine.applySettings();
        this.renderSettings();
      });
    });

    this.uiRoot.querySelectorAll<HTMLElement>('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggle as
          | 'bloomEnabled'
          | 'rainEnabled'
          | 'cameraShake'
          | 'cameraFovEffects'
          | 'touchControlsAuto'
          | 'hapticsEnabled'
          | 'batterySaver'
          | 'fpsCap30';
        const cur = this.saveManager.getData().settings[key];
        this.saveManager.updateSettings({ [key]: !cur });
        this.engine.applySettings();
        this.renderSettings();
      });
    });

    this.bindClick('reset-save', () => {
      this.saveManager.resetAll();
      this.engine.applySettings();
      this.engine.refreshShowroomCar(this.saveManager.getData().selectedCarId);
      this.renderSettings();
    });
  }

  private renderHowToPlay(): void {
    this.screenHost.innerHTML = `
      <div class="screen" data-screen="how-to-play">
        <div class="top-bar">
          <div>
            <div class="brand-title">HOW TO <span class="accent-cyan">PLAY</span></div>
            <div class="subtitle">Controls, Drifting & Race Rules</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Menu</button>
        </div>

        <div class="card-grid" style="margin-top:12px;">
          <div class="panel">
            <h3 style="color:var(--cyan);margin-bottom:10px;">Keyboard Controls</h3>
            <table class="data-table">
              <tbody>
                <tr><td>Accelerate</td><td><strong>W / ↑</strong></td></tr>
                <tr><td>Brake / Reverse</td><td><strong>S / ↓</strong></td></tr>
                <tr><td>Steer Left / Right</td><td><strong>A / D or ← / →</strong></td></tr>
                <tr><td>Handbrake / Drift</td><td><strong>SPACE</strong></td></tr>
                <tr><td>Nitro Boost</td><td><strong>SHIFT</strong></td></tr>
                <tr><td>Change Camera</td><td><strong>C</strong></td></tr>
                <tr><td>Reset Car</td><td><strong>R</strong></td></tr>
                <tr><td>Pause / Resume</td><td><strong>ESC</strong></td></tr>
              </tbody>
            </table>
          </div>

          <div class="panel">
            <h3 style="color:var(--cyan);margin-bottom:10px;">Mobile & Pro Tips</h3>
            <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.6;">
              • <strong>Multi-Touch Ready:</strong> Steer with your left thumb while holding Gas, Brake, Drift, or Nitro with your right thumb.<br/><br/>
              • <strong>Drift to Charge Nitro:</strong> Tap <strong>Space / DRIFT</strong> entering sharp hairpins to kick the tail out and rapidly recharge your Nitro tank.<br/><br/>
              • <strong>Stay on Asphalt:</strong> Leaving the road slows your car down. Hit <strong>R / RST</strong> anytime to recover onto the last checkpoint.<br/><br/>
              • <strong>Upgrade in Garage:</strong> Spend prize Credits on new supercars, paint jobs, rims, and Engine / Handling / Nitro upgrades.
            </p>
          </div>
        </div>
        <div></div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));
  }

  private renderAndroidDownload(): void {
    const releaseMeta = {
      version: '1.0.0 (Build 1)',
      minAndroid: 'Android 8.0 Oreo (API 26+)',
      apkSize: '3.21 MiB (Signed Release)',
      sha256: '7CBE37386357C75E78A4DFF4D88D23268C5E156FA32C12D2D0E01AA365E06B02',
      releasesUrl: 'https://github.com/ToufiqLarvox/velocity-x-racing/releases/download/v1.0.0-android/Velocity-X-Racing-v1.0.0-release.apk',
      repoUrl: 'https://github.com/ToufiqLarvox/velocity-x-racing'
    };

    this.screenHost.innerHTML = `
      <div class="screen" data-screen="android-download">
        <div class="top-bar">
          <div>
            <div class="brand-title">ANDROID <span class="accent-cyan">EDITION</span></div>
            <div class="subtitle">Offline Native APK • Capacitor 9 • Landscape Fullscreen</div>
          </div>
          <button type="button" class="btn btn-sm" data-action="back">← Menu</button>
        </div>

        <div class="card-grid" style="margin-top:12px;">
          <div class="panel" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;gap:14px;">
              <img src="./icon-192.png" alt="Velocity X Racing Icon" style="width:72px;height:72px;border-radius:16px;border:1px solid var(--cyan);" />
              <div>
                <div class="tag">v${releaseMeta.version}</div>
                <h3 style="margin-top:6px;">Velocity X Racing</h3>
                <div style="font-size:0.82rem;color:var(--text-muted);margin-top:2px;">
                  ${releaseMeta.minAndroid} • ${releaseMeta.apkSize}
                </div>
              </div>
            </div>

            <p style="font-size:0.86rem;color:var(--text-muted);line-height:1.5;">
              100% offline-capable Android racing game featuring Circuit Racing, Time Trial with Ghost Replay, Endless Highway, 5 customizable supercars, 4 tracks, optional haptics, and Battery Saver mode. Zero ads, zero tracking, zero internet required.
            </p>

            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <a class="btn btn-primary" href="${releaseMeta.releasesUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                Download for Android
              </a>
              <button type="button" class="btn" data-action="play-online">Play Online</button>
              <a class="btn" href="${releaseMeta.repoUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">
                GitHub Repo
              </a>
            </div>

            <div style="background:rgba(0,0,0,0.3);padding:10px;border-radius:6px;border:1px solid var(--border-subtle);">
              <div class="hud-sub">SHA-256 CHECKSUM (SIGNED RELEASE)</div>
              <div style="font-family:Consolas,monospace;font-size:0.72rem;word-break:break-all;margin-top:4px;color:var(--cyan);" id="apk-sha-val">${releaseMeta.sha256}</div>
              <button type="button" class="btn btn-sm" style="margin-top:8px;" id="copy-sha-btn">Copy SHA-256</button>
            </div>
          </div>

          <div class="panel" style="display:flex;flex-direction:column;gap:10px;">
            <h3 style="color:var(--cyan);">Installation & Release Notes</h3>
            <p style="font-size:0.85rem;color:var(--text-muted);line-height:1.55;">
              <strong>How to Install:</strong><br/>
              1. Download the APK from GitHub Releases.<br/>
              2. Open the APK on your Android 8.0+ device and allow <em>Install unknown apps</em> if prompted.<br/>
              3. Launch <strong>Velocity X Racing</strong> — works offline from first launch.<br/><br/>
              <strong>Release Notes (v1.0.0):</strong><br/>
              • Full 3D Three.js + Rapier3D physics engine.<br/>
              • Multi-touch steering, gas, brake/reverse, drift & nitro.<br/>
              • Immersive landscape mode, hardware back-button pause, and durable native save data.<br/>
              • Settings include Low/Medium/High/Auto presets, 30 FPS Cap, Battery Saver, and Haptics.
            </p>
          </div>
        </div>
        <div></div>
      </div>
    `;

    this.bindClick('back', () => this.showScreen('menu'));
    this.bindClick('play-online', () => {
      this.selectedMode = 'circuit';
      void this.launchSelectedRace();
    });
    this.uiRoot.querySelector('#copy-sha-btn')?.addEventListener('click', () => {
      void navigator.clipboard?.writeText(releaseMeta.sha256);
      const btn = this.uiRoot.querySelector<HTMLButtonElement>('#copy-sha-btn');
      if (btn) btn.textContent = 'Copied!';
    });
  }

  private bindClick(action: string, handler: () => void): void {
    const el = this.uiRoot.querySelector(`[data-action="${action}"]`);
    el?.addEventListener('click', () => {
      this.engine.audioManager.unlock();
      this.engine.audioManager.playClick();
      void NativeBridge.hapticLight();
      handler();
    });
  }
}

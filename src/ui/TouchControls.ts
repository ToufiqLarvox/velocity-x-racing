import { InputManager } from '../input/InputManager';

export interface TouchControlHooks {
  onCamera: () => void;
  onPause: () => void;
  onReset: () => void;
  onInteract: () => void;
}

export class TouchControls {
  private container: HTMLElement;
  private activePointers = new Map<number, string>();
  private enabled = false;
  private sensitivity = 1.0;

  constructor(
    parent: HTMLElement,
    private readonly input: InputManager,
    private readonly hooks: TouchControlHooks
  ) {
    this.container = document.createElement('div');
    this.container.className = 'touch-controls hidden';
    this.container.innerHTML = `
      <div class="touch-left">
        <button type="button" class="touch-btn touch-steer" data-action="left" aria-label="Steer Left">◀</button>
        <button type="button" class="touch-btn touch-steer" data-action="right" aria-label="Steer Right">▶</button>
      </div>
      <div class="touch-top-actions">
        <button type="button" class="touch-btn touch-small" data-action="camera" aria-label="Camera">CAM</button>
        <button type="button" class="touch-btn touch-small" data-action="reset" aria-label="Reset Car">RST</button>
        <button type="button" class="touch-btn touch-small" data-action="pause" aria-label="Pause">❚❚</button>
      </div>
      <div class="touch-right">
        <div class="touch-aux-col">
          <button type="button" class="touch-btn touch-nitro" data-action="nitro" aria-label="Nitro">NITRO</button>
          <button type="button" class="touch-btn touch-drift" data-action="handbrake" aria-label="Drift / Handbrake">DRIFT</button>
        </div>
        <div class="touch-pedal-col">
          <button type="button" class="touch-btn touch-brake" data-action="brake" aria-label="Brake / Reverse">BRAKE</button>
          <button type="button" class="touch-btn touch-gas" data-action="throttle" aria-label="Accelerate">GAS</button>
        </div>
      </div>
    `;
    parent.appendChild(this.container);
    this.bindEvents();
  }

  public static isTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      (navigator.maxTouchPoints ?? 0) > 0 ||
      'ontouchstart' in window ||
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 920
    );
  }

  public setVisible(visible: boolean): void {
    this.enabled = visible;
    this.container.classList.toggle('hidden', !visible);
    if (!visible) {
      this.clearAllPointers();
    }
  }

  public setSensitivity(sens: number): void {
    this.sensitivity = Math.max(0.6, Math.min(1.4, sens));
  }

  public clearAllPointers(): void {
    this.activePointers.clear();
    this.container.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
    this.syncInput();
  }

  private bindEvents(): void {
    const buttons = Array.from(this.container.querySelectorAll<HTMLButtonElement>('[data-action]'));

    for (const btn of buttons) {
      const action = btn.dataset.action ?? '';

      btn.addEventListener('pointerdown', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        this.hooks.onInteract();

        if (action === 'camera') {
          this.hooks.onCamera();
          return;
        }
        if (action === 'pause') {
          this.hooks.onPause();
          return;
        }
        if (action === 'reset') {
          this.hooks.onReset();
          return;
        }

        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // ignore if synthetic pointer
        }
        this.activePointers.set(e.pointerId, action);
        btn.classList.add('active');
        this.syncInput();
      });

      const release = (e: PointerEvent) => {
        if (this.activePointers.has(e.pointerId)) {
          this.activePointers.delete(e.pointerId);
          btn.classList.remove('active');
          this.syncInput();
        }
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    window.addEventListener('blur', () => this.clearAllPointers());
  }

  private syncInput(): void {
    let left = false;
    let right = false;
    let throttle = false;
    let brake = false;
    let handbrake = false;
    let nitro = false;

    for (const act of this.activePointers.values()) {
      if (act === 'left') left = true;
      else if (act === 'right') right = true;
      else if (act === 'throttle') throttle = true;
      else if (act === 'brake') brake = true;
      else if (act === 'handbrake') handbrake = true;
      else if (act === 'nitro') nitro = true;
    }

    const rawSteer = (left ? 1 : 0) - (right ? 1 : 0);
    const steer = Math.max(-1, Math.min(1, rawSteer * this.sensitivity));

    this.input.setTouchInput({
      steer,
      throttle: throttle ? 1 : 0,
      brake: brake ? 1 : 0,
      handbrake,
      nitro
    });
  }
}

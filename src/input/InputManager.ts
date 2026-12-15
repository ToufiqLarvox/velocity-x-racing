import { InputState } from '../types/game';

export interface InputCallbacks {
  onCameraToggle?: () => void;
  onResetCar?: () => void;
  onPauseToggle?: () => void;
}

const PREVENT_SCROLL_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space'
]);

export class InputManager {
  private keys = new Set<string>();
  private touchState: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false
  };
  private gameplayActive = false;
  private callbacks: InputCallbacks = {};

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onVisibilityChangeBound: () => void;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.clearAll();
    this.onVisibilityChangeBound = () => {
      if (document.hidden) this.clearAll();
    };

    window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
  }

  public setCallbacks(callbacks: InputCallbacks): void {
    this.callbacks = callbacks;
  }

  public setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    if (!active) {
      this.clearAll();
    }
  }

  public clearAll(): void {
    this.keys.clear();
    this.touchState = {
      throttle: 0,
      brake: 0,
      steer: 0,
      handbrake: false,
      nitro: false
    };
  }

  public setTouchInput(patch: Partial<InputState>): void {
    this.touchState = { ...this.touchState, ...patch };
  }

  public getState(): InputState {
    const accelKey = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brakeKey = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const leftKey = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const rightKey = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const handbrakeKey = this.keys.has('Space');
    const nitroKey = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    const keySteer = (leftKey ? 1 : 0) - (rightKey ? 1 : 0);
    const steer = Math.max(-1, Math.min(1, keySteer + this.touchState.steer));

    return {
      throttle: Math.max(accelKey ? 1 : 0, this.touchState.throttle),
      brake: Math.max(brakeKey ? 1 : 0, this.touchState.brake),
      steer,
      handbrake: handbrakeKey || this.touchState.handbrake,
      nitro: nitroKey || this.touchState.nitro
    };
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.gameplayActive && PREVENT_SCROLL_CODES.has(e.code)) {
      e.preventDefault();
    }

    if (e.repeat) {
      this.keys.add(e.code);
      return;
    }

    this.keys.add(e.code);

    if (e.code === 'Escape') {
      this.callbacks.onPauseToggle?.();
      return;
    }

    if (!this.gameplayActive) return;

    if (e.code === 'KeyC') {
      this.callbacks.onCameraToggle?.();
    } else if (e.code === 'KeyR') {
      this.callbacks.onResetCar?.();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
  }
}

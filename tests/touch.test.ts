import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/input/InputManager';
import { TouchControls } from '../src/ui/TouchControls';

describe('TouchControls multi-touch & pointercancel', () => {
  it('supports simultaneous multi-touch steering + gas and clears on pointercancel', () => {
    const parent = document.createElement('div');
    const input = new InputManager();
    let camClicks = 0;

    const tc = new TouchControls(parent, input, {
      onCamera: () => camClicks++,
      onPause: () => {},
      onReset: () => {},
      onInteract: () => {}
    });

    tc.setVisible(true);

    const gasBtn = parent.querySelector<HTMLButtonElement>('[data-action="throttle"]')!;
    const leftBtn = parent.querySelector<HTMLButtonElement>('[data-action="left"]')!;
    const camBtn = parent.querySelector<HTMLButtonElement>('[data-action="camera"]')!;

    const makePtr = (type: string, pointerId: number) => {
      const ev = new Event(type, { bubbles: true }) as unknown as PointerEvent;
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      return ev;
    };

    const downGas = makePtr('pointerdown', 1);
    const downLeft = makePtr('pointerdown', 2);

    gasBtn.dispatchEvent(downGas);
    leftBtn.dispatchEvent(downLeft);

    const activeState = input.getState();
    expect(activeState.throttle).toBe(1);
    expect(activeState.steer).toBe(1);

    // Cancel gas pointer while keeping left steer held
    const cancelGas = makePtr('pointercancel', 1);
    gasBtn.dispatchEvent(cancelGas);

    const afterCancel = input.getState();
    expect(afterCancel.throttle).toBe(0);
    expect(afterCancel.steer).toBe(1);

    const downCam = makePtr('pointerdown', 3);
    camBtn.dispatchEvent(downCam);
    expect(camClicks).toBe(1);

    input.dispose();
  });
});

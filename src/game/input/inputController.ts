import type { PlayerInput } from '../types';

export interface TouchInputState {
  moveX: number; // -1..1 screen-relative
  moveY: number; // -1..1 screen-relative (up = -1)
  aimX: number; // -1..1 screen-relative from right joystick
  aimY: number; // -1..1 screen-relative from right joystick (up = -1)
  collectQueued: boolean;
  throwQueued: boolean;
  interactQueued: boolean;
}

/**
 * Combines keyboard and mobile dual-joystick touch inputs into a camera-relative PlayerInput frame.
 */
export class InputController {
  private keys = new Set<string>();
  private queuedCollect = false;
  private queuedThrow = false;
  private queuedInteract = false;
  private queuedJump = false;
  private sprinting = false;
  private lastWPressTime = 0;
  private touch: TouchInputState = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    collectQueued: false,
    throwQueued: false,
    interactQueued: false,
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (!wasDown) {
      if (code === 'KeyE') this.queuedCollect = true;
      if (code === 'KeyF') this.queuedInteract = true;
      if (code === 'Enter') this.queuedThrow = true;
      if (code === 'Space') this.queuedJump = true;
      if (code === 'KeyW') {
        const now = performance.now();
        if (now - this.lastWPressTime <= 300) {
          this.sprinting = true;
        }
        this.lastWPressTime = now;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyW') {
      this.sprinting = false;
    }
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.sprinting = false;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.queuedThrow = true;
    }
  };

  public attach(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousedown', this.handleMouseDown);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mousedown', this.handleMouseDown);
    this.keys.clear();
  }

  public setTouchMove(x: number, y: number): void {
    this.touch.moveX = x;
    this.touch.moveY = y;
  }

  public setTouchAim(x: number, y: number): void {
    this.touch.aimX = x;
    this.touch.aimY = y;
  }

  public getTouchAim(): { x: number; y: number } {
    return { x: this.touch.aimX, y: this.touch.aimY };
  }

  public triggerCollect(): void {
    this.touch.collectQueued = true;
  }

  public triggerThrow(): void {
    this.touch.throwQueued = true;
  }

  public triggerInteract(): void {
    this.touch.interactQueued = true;
  }

  /**
   * Builds one simulation input frame using the current camera yaw angle so
   * "Forward" (W / Joystick Up) always matches the player's screen perspective.
   * When forceAimToForward is true (first-person shooter view), the player always
   * aims directly toward the center crosshair.
   */
  public sample(
    cameraForwardX: number,
    cameraForwardZ: number,
    forceAimToForward = false,
  ): PlayerInput {
    let rawRight = 0;
    let rawForward = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rawRight -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rawRight += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) rawForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) rawForward -= 1;

    // Blend left virtual joystick when active
    if (Math.hypot(this.touch.moveX, this.touch.moveY) > 0.08) {
      rawRight = this.touch.moveX;
      rawForward = -this.touch.moveY;
    }

    const rawMag = Math.hypot(rawRight, rawForward);
    if (rawMag > 1) {
      rawRight /= rawMag;
      rawForward /= rawMag;
    }

    // Horizontal camera basis vectors
    const fLen = Math.hypot(cameraForwardX, cameraForwardZ) || 1;
    const fX = cameraForwardX / fLen;
    const fZ = cameraForwardZ / fLen;
    // Right = forward × up(0,1,0) => (-fZ, fX)
    const rX = -fZ;
    const rZ = fX;

    const moveX = fX * rawForward + rX * rawRight;
    const moveZ = fZ * rawForward + rZ * rawRight;

    // Aiming: in FPS mode ALWAYS lock aim straight along the camera crosshair
    let aimDirX = 0;
    let aimDirZ = 0;
    if (forceAimToForward) {
      aimDirX = fX;
      aimDirZ = fZ;
    } else if (Math.hypot(this.touch.aimX, this.touch.aimY) > 0.14) {
      const aRight = this.touch.aimX;
      const aForward = -this.touch.aimY;
      aimDirX = fX * aForward + rX * aRight;
      aimDirZ = fZ * aForward + rZ * aRight;
      const aLen = Math.hypot(aimDirX, aimDirZ) || 1;
      aimDirX /= aLen;
      aimDirZ /= aLen;
    }

    const collectPressed = this.queuedCollect || this.touch.collectQueued;
    const throwPressed = this.queuedThrow || this.touch.throwQueued;
    const interactPressed = this.queuedInteract || this.touch.interactQueued;
    const jumpPressed = this.queuedJump;
    const sprint = this.sprinting && this.keys.has('KeyW');

    this.queuedCollect = false;
    this.queuedThrow = false;
    this.queuedInteract = false;
    this.queuedJump = false;
    this.touch.collectQueued = false;
    this.touch.throwQueued = false;
    this.touch.interactQueued = false;

    return {
      moveX,
      moveZ,
      aimDirX,
      aimDirZ,
      collectPressed,
      throwPressed,
      interactPressed,
      jumpPressed,
      sprint,
    };
  }
}

import type { ControlInputState } from '../types/game';

export type TouchAction =
  | 'left'
  | 'right'
  | 'throttle'
  | 'brake'
  | 'nitrous'
  | 'wheelie'
  | 'horn'
  | 'ascend'
  | 'descend';

export class InputController {
  private keys = new Set<string>();
  private touchActive: Record<TouchAction, boolean> = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    nitrous: false,
    wheelie: false,
    horn: false,
    ascend: false,
    descend: false,
  };

  private smoothedThrottle = 0;
  private smoothedBrake = 0;
  private smoothedSteer = 0;

  private pendingShiftUp = false;
  private pendingShiftDown = false;
  private pendingCameraToggle = false;
  private pendingPause = false;
  private pendingHeadlightToggle = false;
  private pendingBeamModeToggle = false;
  private pendingIndicatorLeftToggle = false;
  private pendingIndicatorRightToggle = false;
  private pendingHazardToggle = false;
  private pendingFlightToggle = false;
  private pendingStabilise = false;
  private pendingLand = false;
  private pendingMountToggle = false;

  private attached = false;

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Ignore game keybindings while user is typing in a text input (e.g. Rider Name)
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'Space' ||
      (e.shiftKey &&
        (code === 'KeyW' ||
          code === 'KeyA' ||
          code === 'KeyS' ||
          code === 'KeyD'))
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      if (code === 'KeyE') this.pendingShiftUp = true;
      if (code === 'KeyQ') this.pendingShiftDown = true;
      if (code === 'KeyC') this.pendingCameraToggle = true;
      if (code === 'KeyL') this.pendingHeadlightToggle = true;
      if (code === 'KeyB') this.pendingBeamModeToggle = true;
      if (code === 'KeyZ' || code === 'BracketLeft') {
        this.pendingIndicatorLeftToggle = true;
      }
      if (code === 'KeyX' || code === 'BracketRight') {
        this.pendingIndicatorRightToggle = true;
      }
      if (code === 'KeyV') this.pendingHazardToggle = true;
      if (code === 'KeyF') this.pendingFlightToggle = true;
      if (code === 'KeyT') this.pendingStabilise = true;
      if (code === 'KeyG') this.pendingLand = true;
      if (code === 'KeyM') this.pendingMountToggle = true;
      if (code === 'Escape' || code === 'KeyP') this.pendingPause = true;
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'ShiftLeft') {
      e.preventDefault();
    }
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.resetTouch();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.resetTouch();
    }
  };

  public attach(): void {
    if (this.attached) return;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp, { passive: false });
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.attached = true;
  }

  public detach(): void {
    if (!this.attached) return;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.attached = false;
  }

  public setTouchAction(action: TouchAction, active: boolean): void {
    this.touchActive[action] = active;
  }

  public triggerCameraToggle(): void {
    this.pendingCameraToggle = true;
  }

  public triggerHeadlightToggle(): void {
    this.pendingHeadlightToggle = true;
  }

  public triggerBeamModeToggle(): void {
    this.pendingBeamModeToggle = true;
  }

  public triggerIndicatorLeftToggle(): void {
    this.pendingIndicatorLeftToggle = true;
  }

  public triggerIndicatorRightToggle(): void {
    this.pendingIndicatorRightToggle = true;
  }

  public triggerHazardToggle(): void {
    this.pendingHazardToggle = true;
  }

  public triggerFlightToggle(): void {
    this.pendingFlightToggle = true;
  }

  public triggerStabilise(): void {
    this.pendingStabilise = true;
  }

  public triggerLand(): void {
    this.pendingLand = true;
  }

  public triggerMountToggle(): void {
    this.pendingMountToggle = true;
  }

  public triggerPause(): void {
    this.pendingPause = true;
  }

  public triggerShift(direction: 'up' | 'down'): void {
    if (direction === 'up') this.pendingShiftUp = true;
    else this.pendingShiftDown = true;
  }

  public resetTouch(): void {
    this.touchActive.left = false;
    this.touchActive.right = false;
    this.touchActive.throttle = false;
    this.touchActive.brake = false;
    this.touchActive.nitrous = false;
    this.touchActive.wheelie = false;
    this.touchActive.horn = false;
    this.touchActive.ascend = false;
    this.touchActive.descend = false;
  }

  public sample(dt: number): ControlInputState {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    const rawThrottle =
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchActive.throttle
        ? 1
        : 0;

    const rawBrake =
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.touchActive.brake
        ? 1
        : 0;

    // Gas & Brake Priority: pressing Brake temporarily overrides Gas;
    // releasing Brake immediately resumes Gas if Gas is still held (zero input locking).
    const effectiveRawThrottle = rawBrake > 0 ? 0 : rawThrottle;

    const steerLeft =
      this.keys.has('KeyA') ||
      this.keys.has('ArrowLeft') ||
      this.touchActive.left;

    const steerRight =
      this.keys.has('KeyD') ||
      this.keys.has('ArrowRight') ||
      this.touchActive.right;

    const rawSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);

    // Brake immediately cancels NOS input; releasing Brake allows Throttle & NOS to resume cleanly.
    const nitrous =
      rawBrake === 0 &&
      (this.keys.has('ShiftRight') ||
        this.keys.has('KeyN') ||
        this.touchActive.nitrous);

    // Strictly preserve Left Shift for wheelie
    const wheelie =
      this.keys.has('ShiftLeft') ||
      this.keys.has('KeyR') ||
      this.touchActive.wheelie;

    const horn = this.keys.has('KeyH') || this.touchActive.horn;
    const ascend = this.keys.has('Space') || this.touchActive.ascend;
    const descend =
      this.keys.has('ControlLeft') ||
      this.keys.has('KeyU') ||
      this.touchActive.descend;

    const throttleRate = rawBrake > 0 ? 28 : 14;
    const rampThrottle = 1 - Math.exp(-throttleRate * safeDt);
    const rampBrake = 1 - Math.exp(-16 * safeDt);
    const rampSteer = 1 - Math.exp(-16 * safeDt);

    this.smoothedThrottle +=
      (effectiveRawThrottle - this.smoothedThrottle) * rampThrottle;
    this.smoothedBrake += (rawBrake - this.smoothedBrake) * rampBrake;
    this.smoothedSteer += (rawSteer - this.smoothedSteer) * rampSteer;

    const snapshot: ControlInputState = {
      throttle: this.smoothedThrottle,
      brake: this.smoothedBrake,
      steer: this.smoothedSteer,
      nitrous,
      wheelie,
      horn,
      ascend,
      descend,
      shiftUpRequested: this.pendingShiftUp,
      shiftDownRequested: this.pendingShiftDown,
      cameraToggleRequested: this.pendingCameraToggle,
      headlightToggleRequested: this.pendingHeadlightToggle,
      beamModeToggleRequested: this.pendingBeamModeToggle,
      indicatorLeftToggleRequested: this.pendingIndicatorLeftToggle,
      indicatorRightToggleRequested: this.pendingIndicatorRightToggle,
      hazardToggleRequested: this.pendingHazardToggle,
      flightToggleRequested: this.pendingFlightToggle,
      stabiliseRequested: this.pendingStabilise,
      landRequested: this.pendingLand,
      mountToggleRequested: this.pendingMountToggle,
      pauseRequested: this.pendingPause,
    };

    this.pendingShiftUp = false;
    this.pendingShiftDown = false;
    this.pendingCameraToggle = false;
    this.pendingHeadlightToggle = false;
    this.pendingBeamModeToggle = false;
    this.pendingIndicatorLeftToggle = false;
    this.pendingIndicatorRightToggle = false;
    this.pendingHazardToggle = false;
    this.pendingFlightToggle = false;
    this.pendingStabilise = false;
    this.pendingLand = false;
    this.pendingMountToggle = false;
    this.pendingPause = false;

    return snapshot;
  }
}

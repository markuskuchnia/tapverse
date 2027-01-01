/**
 * Tilt steering for tablets and phones (DeviceOrientation). On iOS the browser asks for
 * permission first; that must happen inside a tap (the "Spielen" button). Without a browser
 * (tests) everything here quietly does nothing.
 */
import { clamp } from '../../core/math';

export type Steering = 'tilt' | 'touch';

/** Degrees of tilt for full speed, and the dead zone around level. */
const FULL_TILT = 24;
const DEAD_ZONE = 2.5;

interface OrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>;
}

/** Does this browser know tilt at all? */
export function tiltSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

/**
 * Asks for tilt permission where needed (iOS). Call it directly from a tap.
 * Resolves 'granted', 'denied' or 'unsupported'.
 */
export function requestTilt(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!tiltSupported()) return Promise.resolve('unsupported');
  const ctor = (window as unknown as { DeviceOrientationEvent: OrientationEventWithPermission }).DeviceOrientationEvent;
  if (typeof ctor.requestPermission !== 'function') return Promise.resolve('granted');
  try {
    return ctor
      .requestPermission()
      .then((r) => (r === 'granted' ? 'granted' : 'denied'))
      .catch(() => 'denied' as const);
  } catch {
    return Promise.resolve('denied');
  }
}

/** Turns a tilt angle (degrees, right = positive) into steering -1..1. */
export function tiltToSteer(deg: number): number {
  const a = Math.abs(deg);
  if (a < DEAD_ZONE) return 0;
  return clamp((Math.sign(deg) * (a - DEAD_ZONE)) / (FULL_TILT - DEAD_ZONE), -1, 1);
}

/** Listens to the device tilt while a run is on. */
export class TiltSensor {
  private steerValue = 0;
  private events = 0;
  private readonly onOrient = (e: DeviceOrientationEvent): void => {
    if (e.gamma === null || e.beta === null) return;
    this.events++;
    // portrait: gamma is left/right; in landscape use beta (the game is portrait, but be kind)
    const angle = typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : 0;
    let deg = e.gamma;
    if (angle === 90) deg = e.beta;
    else if (angle === 270 || angle === -90) deg = -e.beta;
    else if (angle === 180) deg = -e.gamma;
    this.steerValue = tiltToSteer(deg);
  };

  start(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('deviceorientation', this.onOrient);
  }

  stop(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('deviceorientation', this.onOrient);
  }

  /** Has the device sent any tilt yet? */
  get alive(): boolean {
    return this.events > 0;
  }

  get steer(): number {
    return this.steerValue;
  }
}

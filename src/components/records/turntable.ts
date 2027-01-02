/** 33 1/3 revolutions per minute, the speed every long-playing record was cut for. */
export const TURN_MS = 1800;
const START_MS = 1500;
const STOP_MS = 1150;

type Phase = 'rest' | 'starting' | 'turning' | 'stopping';

/**
 * Spins one element like a belt-driven platter: it gathers speed, holds
 * 33 1/3 rpm and coasts to a stop. The steady part is a single compositor
 * animation, so a turning record costs no script at all.
 *
 * Both ramps use curves that are exactly t² and 1-(1-t)², whose end and start
 * speeds equal the steady turn. That is why the joins cannot be seen.
 */
export class Turntable {
  private animation: Animation | null = null;
  private phase: Phase = 'rest';
  private from = 0;
  private sweep = 0;
  private duration = TURN_MS;
  private readonly disc: HTMLElement;

  constructor(disc: HTMLElement) {
    this.disc = disc;
  }

  get state(): Phase {
    return this.phase;
  }

  private angle(): number {
    const elapsed = Number(this.animation?.currentTime ?? 0);
    const progress = this.phase === 'turning'
      ? (elapsed % this.duration) / this.duration
      : Math.min(1, elapsed / this.duration);
    if (this.phase === 'rest') return this.from;
    if (this.phase === 'starting') return this.from + this.sweep * progress * progress;
    if (this.phase === 'stopping') return this.from + this.sweep * (1 - (1 - progress) ** 2);
    return this.from + this.sweep * progress;
  }

  private run(phase: Phase, sweep: number, duration: number, easing: string, iterations = 1) {
    const from = this.angle() % 360;
    const previous = this.animation;
    this.phase = phase;
    this.from = from;
    this.sweep = sweep;
    this.duration = duration;
    this.animation = this.disc.animate(
      [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${from + sweep}deg)` }],
      { duration, easing, iterations, fill: 'forwards' },
    );
    previous?.cancel();
    return this.animation;
  }

  start() {
    if (this.phase === 'starting' || this.phase === 'turning' || !this.disc.animate) return;
    const ramp = this.run('starting', (180 * START_MS) / TURN_MS, START_MS, 'cubic-bezier(0.3333, 0, 0.6667, 0.3333)');
    ramp.onfinish = () => {
      if (this.animation === ramp) this.run('turning', 360, TURN_MS, 'linear', Infinity);
    };
  }

  stop() {
    if (this.phase === 'rest' || this.phase === 'stopping') return;
    const ramp = this.run('stopping', (180 * STOP_MS) / TURN_MS, STOP_MS, 'cubic-bezier(0.3333, 0.6667, 0.6667, 1)');
    ramp.onfinish = () => {
      if (this.animation !== ramp) return;
      this.from = (this.from + this.sweep) % 360;
      this.phase = 'rest';
    };
  }

  /** Holds the record where it is without a coast, for records that leave the page. */
  dispose() {
    this.animation?.cancel();
    this.animation = null;
    this.phase = 'rest';
  }
}

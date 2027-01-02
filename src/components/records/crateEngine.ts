import {
  CRATE_SPRING,
  DISC_IN_SPRING,
  DISC_OUT_SPRING,
  clampIndex,
  flickTarget,
  isAtRest,
  resistEnds,
  stepSpring,
  type SpringState,
} from './crateMotion';

/** Everything the page needs to draw one instant of the crate. */
export interface CrateFrame {
  /** Record standing in the opening, with fractions while a sleeve turns. */
  position: number;
  /** 0 with the record inside its sleeve, 1 with it drawn out. */
  disc: number;
  /** Records per second going past the opening. */
  drift: number;
}

interface CrateCallbacks {
  paint: (frame: CrateFrame) => void;
  /** The chosen record starts to leave its sleeve. */
  onRise: () => void;
}

/** Sleeves really turned on a long jump; the ones before them are skipped. */
const LONGEST_JOURNEY = 7;

/**
 * Moves the crate. It owns two springs (the crate and the record in the
 * opening) and a frame loop that exists only while one of them is moving: a
 * crate at rest, off screen or in a still mode schedules nothing.
 */
export class CrateEngine {
  private position: SpringState;
  private disc: SpringState = { value: 0, velocity: 0 };
  private target: number;
  private count: number;
  private moving = false;
  private held = false;
  private risen = false;
  private frame = 0;
  private before = 0;
  private readonly callbacks: CrateCallbacks;

  constructor(index: number, count: number, callbacks: CrateCallbacks) {
    this.count = count;
    this.target = clampIndex(index, count);
    this.position = { value: this.target, velocity: 0 };
    this.callbacks = callbacks;
  }

  get state(): CrateFrame {
    return { position: this.position.value, disc: this.disc.value, drift: this.position.velocity };
  }

  get chosen(): number {
    return this.target;
  }

  get isRunning(): boolean {
    return this.frame !== 0;
  }

  /** Leaves the chosen sleeve one flip away, so arriving on screen turns it to face the visitor. */
  waitClosed() {
    this.stopLoop();
    this.position = { value: this.target - 1, velocity: 0 };
    this.disc = { value: 0, velocity: 0 };
    this.risen = false;
    this.callbacks.paint(this.state);
  }

  /** Allows motion, or settles everything at once where it is going. */
  setMoving(moving: boolean) {
    this.moving = moving;
    if (moving) this.run();
    else this.settle();
  }

  setCount(count: number) {
    this.count = count;
    this.goTo(this.target);
  }

  goTo(index: number) {
    const next = clampIndex(index, this.count);
    if (next !== this.target) this.risen = false;
    this.target = next;
    this.held = false;
    if (!this.moving) {
      this.settle();
      return;
    }
    const gap = next - this.position.value;
    if (Math.abs(gap) > LONGEST_JOURNEY) {
      this.position = { value: next - Math.sign(gap) * LONGEST_JOURNEY, velocity: this.position.velocity };
    }
    this.run();
  }

  /** Follows a hand. `position` is where the hand wants the crate to be. */
  drag(position: number, velocity: number) {
    this.held = true;
    this.risen = false;
    this.position = { value: resistEnds(position, this.count), velocity };
    if (this.moving) this.run();
    else this.callbacks.paint({ ...this.state, disc: 0, drift: 0 });
  }

  /** Lets go and returns the record the crate will stop at. */
  release(velocity: number): number {
    const landing = flickTarget(this.position.value, velocity, this.count);
    this.position.velocity = velocity;
    this.goTo(landing);
    return landing;
  }

  dispose() {
    this.stopLoop();
    this.moving = false;
  }

  private settle() {
    this.stopLoop();
    this.held = false;
    this.position = { value: this.target, velocity: 0 };
    this.disc = { value: 1, velocity: 0 };
    this.risen = true;
    this.callbacks.paint(this.state);
  }

  private stopLoop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.before = 0;
  }

  private run() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    const seconds = this.before ? (now - this.before) / 1000 : 1 / 60;
    this.before = now;

    if (!this.held) {
      this.position = stepSpring(this.position, this.target, CRATE_SPRING, seconds);
      if (isAtRest(this.position, this.target)) this.position = { value: this.target, velocity: 0 };
    }

    // The record waits for its sleeve to face the room, and hides before it turns away.
    const facing = !this.held && Math.abs(this.position.value - this.target) < 0.09;
    const out = facing ? 1 : 0;
    if (facing && !this.risen) {
      this.risen = true;
      this.callbacks.onRise();
    }
    this.disc = stepSpring(this.disc, out, facing ? DISC_OUT_SPRING : DISC_IN_SPRING, seconds);
    if (isAtRest(this.disc, out)) this.disc = { value: out, velocity: 0 };

    this.callbacks.paint(this.state);

    const done = this.held
      ? this.disc.value === 0
      : this.position.value === this.target && this.disc.value === out;
    if (done) {
      this.frame = 0;
      this.before = 0;
    } else {
      this.frame = requestAnimationFrame(this.tick);
    }
  };
}

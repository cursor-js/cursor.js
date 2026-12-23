import { random } from 'remotion';

/** A position in the composition, in pixels from its top left corner. */
export interface CursorPosition {
  x: number;
  y: number;
}

/** A CSS selector inside the `<CursorStage>`, or a position in the composition. */
export type CursorTarget = string | CursorPosition;

export interface CursorScriptOptions {
  /** Where the cursor is at the start. Default: the middle of the composition. */
  from?: CursorTarget;
  /**
   * How fast the cursor moves. A move takes 0.5 seconds at `1` and twice as long at `0.5`.
   * @default 0.6
   */
  speed?: number;
  /**
   * Changes the curves of the moves and the rhythm of the typing. The same seed always gives the
   * same video.
   * @default 'cursor.js'
   */
  seed?: string | number;
}

export interface MoveOptions {
  /** Milliseconds that the move takes. Replaces the time that `speed` gives. */
  duration?: number;
}

export interface TypeOptions extends MoveOptions {
  /**
   * Average milliseconds between two characters.
   * @default 70
   */
  delay?: number;
}

export interface SayOptions {
  /** Milliseconds that the line stays. Default: 50 ms for each character, at least a second. */
  duration?: number;
}

/** A place that the cursor goes to. `null` is the middle of the composition. */
export interface Place {
  target: CursorTarget | null;
  /** The target is looked up as it is at this moment. */
  arrivesAt: number;
}

export interface Move {
  /** Index of a place. */
  from: number;
  /** Index of a place. */
  to: number;
  startsAt: number;
  endsAt: number;
}

export interface Press {
  /** Index of a place. */
  place: number;
  target: CursorTarget;
  downAt: number;
  /** The click counts from here. */
  upAt: number;
}

export interface Saying {
  text: string;
  startsAt: number;
  endsAt: number;
}

interface Keystroke {
  target: CursorTarget;
  character: string;
  at: number;
}

interface Timeline {
  now: number;
  places: readonly Place[];
  moves: readonly Move[];
  presses: readonly Press[];
  keystrokes: readonly Keystroke[];
  sayings: readonly Saying[];
}

/** What the cursor does at one moment of a script. */
export interface CursorMoment {
  /** Index of the place that the cursor comes from. */
  from: number;
  /** Index of the place that the cursor goes to or stays on. */
  to: number;
  /** How far the cursor is on its way, from 0 to 1. It is 1 while the cursor stays. */
  progress: number;
  /** The target that the cursor is on, or `null` while it moves. */
  over: CursorTarget | null;
  pressed: boolean;
  saying: Saying | null;
}

const MOVE_MS = 500;

/** A person looks where they are before they click. */
const SETTLE_MS = 200;

/** Longer than on a page, so that the press is visible in a video with 24 frames per second. */
const PRESS_MS = 130;

/** A short break after a click, so that the next move does not start from a pressed cursor. */
const RELEASE_MS = 120;

function assertTime(name: string, ms: number) {
  if (!Number.isFinite(ms) || ms < 0) {
    throw new Error(`cursorScript: ${name} must be a number of milliseconds, but it is ${ms}.`);
  }
}

export function isSameTarget(a: CursorTarget | null, b: CursorTarget | null): boolean {
  if (typeof a !== 'object' || typeof b !== 'object') return a === b;
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y);
}

function splitCharacters(text: string): string[] {
  return Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
}

/**
 * What the cursor does, as a timeline. Every step returns a new script, so a script can be shared
 * and continued. All times are fixed when a step is added; nothing depends on the layout.
 */
export class CursorScript {
  readonly seed: string;
  private readonly speed: number;
  private readonly timeline: Timeline;

  constructor(options: CursorScriptOptions = {}, timeline?: Timeline) {
    const { from = null, speed = 0.6, seed = 'cursor.js' } = options;
    if (!(speed > 0)) throw new Error(`cursorScript: speed must be above 0, but it is ${speed}.`);

    this.speed = speed;
    this.seed = String(seed);
    this.timeline = timeline ?? {
      now: 0,
      places: [{ target: from, arrivesAt: 0 }],
      moves: [],
      presses: [],
      keystrokes: [],
      sayings: [],
    };
  }

  /** Lets time pass. */
  wait(ms: number): CursorScript {
    assertTime('wait()', ms);
    return this.with({ now: this.timeline.now + ms });
  }

  /** Moves to a target and stays there. */
  hover(target: CursorTarget, { duration = MOVE_MS / this.speed }: MoveOptions = {}): CursorScript {
    assertTime('duration', duration);
    const { now, places, moves } = this.timeline;
    const from = places.length - 1;
    if (isSameTarget(places[from].target, target)) return this;

    const endsAt = now + duration;
    return this.with({
      now: endsAt,
      places: [...places, { target, arrivesAt: endsAt }],
      moves: [...moves, { from, to: from + 1, startsAt: now, endsAt }],
    });
  }

  /** The same as `hover()`. Reads better with a position. */
  move(target: CursorTarget, options?: MoveOptions): CursorScript {
    return this.hover(target, options);
  }

  /** Moves to a target and clicks it. */
  click(target: CursorTarget, options?: MoveOptions): CursorScript {
    const arrived = this.hover(target, options);
    const { now, places, presses } = arrived.timeline;
    const downAt = now + SETTLE_MS;
    const upAt = downAt + PRESS_MS;

    return arrived.with({
      now: upAt + RELEASE_MS,
      presses: [...presses, { place: places.length - 1, target, downAt, upAt }],
    });
  }

  /** Clicks a target and types into it. Show the text with `useCursor().typed(target)`. */
  type(target: CursorTarget, text: string, options: TypeOptions = {}): CursorScript {
    const { delay = 70, ...moveOptions } = options;
    assertTime('delay', delay);
    const clicked = this.click(target, moveOptions);
    const keystrokes = [...clicked.timeline.keystrokes];
    let { now } = clicked.timeline;

    for (const character of splitCharacters(text)) {
      now += delay * (0.5 + random(`${this.seed}-key-${keystrokes.length}`));
      keystrokes.push({ target, character, at: now });
    }

    return clicked.with({ now: now + delay, keystrokes });
  }

  /** Shows a line next to the cursor and waits until it is gone. */
  say(text: string, options: SayOptions = {}): CursorScript {
    const { duration = Math.max(1000, text.length * 50) } = options;
    assertTime('duration', duration);
    const { now, sayings } = this.timeline;
    const endsAt = now + duration;
    return this.with({ now: endsAt, sayings: [...sayings, { text, startsAt: now, endsAt }] });
  }

  get durationMs(): number {
    return this.timeline.now;
  }

  /** The length of the script, for the `durationInFrames` of a composition. */
  durationInFrames(fps: number): number {
    return Math.max(1, Math.ceil((this.durationMs * fps) / 1000 - 1e-6));
  }

  get places(): readonly Place[] {
    return this.timeline.places;
  }

  get presses(): readonly Press[] {
    return this.timeline.presses;
  }

  /** What the cursor does after `ms` milliseconds. */
  at(ms: number): CursorMoment {
    const { moves, presses, places, sayings } = this.timeline;
    const move = moves.findLast(({ startsAt }) => startsAt <= ms);
    const isMoving = move !== undefined && ms < move.endsAt;
    const to = move?.to ?? 0;

    return {
      from: isMoving ? move.from : to,
      to,
      progress: isMoving ? (ms - move.startsAt) / (move.endsAt - move.startsAt) : 1,
      over: isMoving ? null : places[to].target,
      pressed: presses.some(({ downAt, upAt }) => downAt <= ms && ms < upAt),
      saying: sayings.find(({ startsAt, endsAt }) => startsAt <= ms && ms < endsAt) ?? null,
    };
  }

  /** The text that was typed into a target within the first `ms` milliseconds. */
  typedAt(target: CursorTarget, ms: number): string {
    return this.timeline.keystrokes
      .filter((key) => key.at <= ms && isSameTarget(key.target, target))
      .map(({ character }) => character)
      .join('');
  }

  private with(changes: Partial<Timeline>): CursorScript {
    const { speed, seed } = this;
    return new CursorScript({ speed, seed }, { ...this.timeline, ...changes });
  }
}

/**
 * Starts a script for `<CursorStage>`.
 *
 * ```ts
 * const script = cursorScript().type('#email', 'ada@example.com').click('#send').wait(1000);
 * ```
 */
export function cursorScript(options?: CursorScriptOptions): CursorScript {
  return new CursorScript(options);
}

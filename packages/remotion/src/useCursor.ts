import { createContext, useContext } from 'react';
import { isSameTarget, type CursorScript, type CursorTarget } from './script.js';

interface StageTime {
  script: CursorScript;
  /** Milliseconds since the stage began, also inside a nested `<Sequence>`. */
  ms: number;
  fps: number;
}

export const StageContext = createContext<StageTime | null>(null);

/** What the cursor has done up to the current frame. Use the targets of the script. */
export interface CursorView {
  /** The text that was typed into a target so far. */
  typed(target: CursorTarget): string;
  /** How often a target was clicked so far. */
  clicks(target: CursorTarget): number;
  /** Frames since the last click on a target, for `spring()` and `interpolate()`, or `null`. */
  framesSinceClick(target: CursorTarget): number | null;
  /** Whether the cursor is on a target. */
  isOver(target: CursorTarget): boolean;
  /** Whether the cursor holds the button down on a target. */
  isPressing(target: CursorTarget): boolean;
}

/**
 * Lets the content of a `<CursorStage>` react to the cursor. In a video nothing receives events, so
 * the interface is a function of what the cursor has done.
 */
export function useCursor(): CursorView {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useCursor() only works inside a <CursorStage>.');

  const { script, ms, fps } = stage;
  const moment = script.at(ms);
  const clicksOn = (target: CursorTarget) =>
    script.presses.filter((press) => press.upAt <= ms && isSameTarget(press.target, target));
  const isOver = (target: CursorTarget) => isSameTarget(moment.over, target);

  return {
    typed: (target) => script.typedAt(target, ms),
    clicks: (target) => clicksOn(target).length,
    framesSinceClick: (target) => {
      const last = clicksOn(target).at(-1);
      return last ? ((ms - last.upAt) * fps) / 1000 : null;
    },
    isOver,
    isPressing: (target) => moment.pressed && isOver(target),
  };
}

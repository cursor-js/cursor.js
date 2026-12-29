import type { Cursor } from '../core/Cursor.js';

export interface CursorPlugin {
  name: string;
  install: (cursor: Cursor) => void;
  // Lifecycle hooks
  onMoveStart?: (x: number, y: number) => void;
  onMove?: (x: number, y: number) => void;
  onClickStart?: (target: Element) => void;
  onHoverStart?: (target: Element) => void;
  /** A press does not reach its target, because `touched` covers it and gets the events. */
  onMiss?: (target: Element, touched: Element) => void;
  /** The mouse button goes down. `onClickStart` comes earlier, when the cursor gets ready. */
  onPress?: (target: Element) => void;
  /** The mouse button comes up again. */
  onRelease?: (target: Element) => void;
  onTypeStart?: (text: string) => void;
  onTypeEnd?: () => void;
  /** `type()` or `key()` presses a key, such as `a`, a space or `Enter`. */
  onKeyDown?: (key: string) => void;
  onKeyUp?: (key: string) => void;
  onStateChange?: (newState: Record<string, any>, oldState: Record<string, any>) => void;
  onPause?: () => void;
  onResume?: () => void;
  /** A step failed. The steps that wait behind it are skipped. */
  onError?: (error: unknown) => void;
  onDestroy?: () => void;
}

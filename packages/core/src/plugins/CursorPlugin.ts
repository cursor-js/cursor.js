import type { Cursor } from '../core/Cursor.js';

export interface CursorPlugin {
  name: string;
  install: (cursor: Cursor) => void;
  // Lifecycle hooks
  onMoveStart?: (x: number, y: number) => void;
  onMove?: (x: number, y: number) => void;
  onClickStart?: (target: Element) => void;
  onHoverStart?: (target: Element) => void;
  onTypeStart?: (text: string) => void;
  onTypeEnd?: () => void;
  onStateChange?: (newState: Record<string, any>, oldState: Record<string, any>) => void;
  onPause?: () => void;
  onResume?: () => void;
  /** A step failed. The steps that wait behind it are skipped. */
  onError?: (error: unknown) => void;
  onDestroy?: () => void;
}

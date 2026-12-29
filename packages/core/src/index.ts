export {
  Cursor,
  type CursorEvent,
  type CursorOptions,
  type CursorPoint,
  type CursorStartPoint,
  type DragDistance,
  type DragOptions,
  type EventCallback,
  type WaitForOptions,
  type WaitForPressOptions,
} from './core/Cursor.js';
export type { CursorTarget, ElementTarget, TargetBox, VirtualElement } from './core/targets.js';
export { GhostCursor, type GhostCursorOptions } from './core/GhostCursor.js';
export { EventDispatcher, type PointerPosition } from './core/EventDispatcher.js';
export * from './core/utils.js';
export * from './plugins/index.js';

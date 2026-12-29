import { boxToPointAt, frameOffset, isElement, parentOf, windowOf } from './dom.js';

/** A box in the window, such as the result of `getBoundingClientRect()`. A size of 0 is a point. */
export interface TargetBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A place on the page that has no element of its own, such as a control inside an iframe or a mark
 * on a canvas. The virtual elements of Floating UI fit as well.
 */
export interface VirtualElement {
  getBoundingClientRect(): TargetBox;
}

/** A selector, an element, or a function that finds the element when the step runs. */
export type ElementTarget = string | Element | (() => Element | null | undefined);

/** Where the cursor can go: an element, or a place that moves. */
export type CursorTarget =
  | ElementTarget
  | VirtualElement
  | (() => Element | VirtualElement | TargetBox | null | undefined);

function hasBox(element: Element): boolean {
  if (document.documentElement.getClientRects().length > 0) {
    return Array.from(element.getClientRects()).some((rect) => rect.width > 0 && rect.height > 0);
  }

  // There is no layout, as in jsdom. An element counts unless a style takes it out of the page.
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return false;
  }
  return true;
}

/** Whether a person can see the element, possibly after scrolling, and use it. */
export function isVisible(element: Element): boolean {
  return (
    element.isConnected &&
    hasBox(element) &&
    !element.closest('[inert]') &&
    getComputedStyle(element).visibility === 'visible'
  );
}

/**
 * What a target stands for at this moment. Of several matches of a selector the first visible one
 * wins, because apps often keep hidden tabs and panels in the page. Without a visible match it is
 * the first one.
 */
export function resolveTarget(target: CursorTarget): Element | VirtualElement | TargetBox | null {
  if (typeof target === 'function') return target() ?? null;
  if (typeof target !== 'string') return target;

  const matches = Array.from(document.querySelectorAll(target));
  if (matches.length < 2) return matches[0] ?? null;
  return matches.find(isVisible) ?? matches[0];
}

/** The element of a target, or `null` when there is none. */
export function findElement(target: ElementTarget): Element | null {
  const found = resolveTarget(target);
  return isElement(found) ? found : null;
}

/** The middle of a target in the window, or `null` while an element is hidden or gone. */
export function centerOf(target: CursorTarget): { x: number; y: number } | null {
  const found = resolveTarget(target);
  if (!found) return null;

  if (isElement(found)) {
    const { left, top, width, height } = boxToPointAt(found);
    if (!found.isConnected || (width === 0 && height === 0)) return null;
    const offset = frameOffset(found);
    return { x: offset.x + left + width / 2, y: offset.y + top + height / 2 };
  }

  const { x, y, width, height } =
    'getBoundingClientRect' in found ? found.getBoundingClientRect() : found;
  return { x: x + width / 2, y: y + height / 2 };
}

/** Whether a target is in the page, and whether a person can see it. */
export function stateOf(target: CursorTarget): { isAttached: boolean; isVisible: boolean } {
  const found: unknown[] =
    typeof target === 'string'
      ? Array.from(document.querySelectorAll(target))
      : [resolveTarget(target)].filter(Boolean);

  // A place without an element is there as long as the target gives one.
  return {
    isAttached: found.some((item) => !isElement(item) || item.isConnected),
    isVisible: found.some((item) => !isElement(item) || isVisible(item)),
  };
}

export function targetNotFound(target: CursorTarget): Error {
  const what = typeof target === 'function' ? 'the target function returned nothing.' : target;
  return new Error(`Element not found: ${what}`);
}

/** Whether a stretch from `start` to `end` sticks out. One that cannot fit needs only its middle. */
function sticksOut(start: number, end: number, middle: number, available: number): boolean {
  if (end - start > available) return middle < 0 || middle > available;
  return start < 0 || end > available;
}

/**
 * Whether the element has to be scrolled to: it sticks out of the window, or a frame or a scroll
 * container hides its middle, where the cursor points.
 */
export function isOutOfView(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  const offset = frameOffset(element);
  const aim = boxToPointAt(element);
  const x = aim.left + aim.width / 2;
  const y = aim.top + aim.height / 2;
  if (
    sticksOut(offset.y + rect.top, offset.y + rect.bottom, offset.y + y, window.innerHeight) ||
    sticksOut(offset.x + rect.left, offset.x + rect.right, offset.x + x, window.innerWidth)
  ) {
    return true;
  }

  const view = windowOf(element);
  if (x < 0 || y < 0 || x > view.innerWidth || y > view.innerHeight) return true;

  // The overflow of the body belongs to the window, so the search ends there.
  const { body } = element.ownerDocument;
  for (let node: Element | null = element; node && node !== body; ) {
    if (getComputedStyle(node).position === 'fixed') return false; // Nothing further up clips it
    node = parentOf(node);
    if (!node || node === body) break;

    const clips = !['', 'visible'].includes(getComputedStyle(node).overflow);
    const box = node.getBoundingClientRect();
    if (clips && (x < box.left || x > box.right || y < box.top || y > box.bottom)) return true;
  }

  return false;
}

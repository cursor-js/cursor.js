import { isElement } from './dom.js';
import { findElement, type ElementTarget } from './targets.js';

/** How long after the release a click can still belong to the same press, for example on touch. */
const CLICK_GRACE_MS = 100;

const DISABLED = ':disabled, [aria-disabled="true"]';
const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
/** Only Space changes these. Where Enter does too, it comes with a click. */
const SPACE_ONLY = '[role="checkbox"], [role="radio"], [role="switch"]';

interface Press {
  event: Event;
  element: Element;
  /** The key that is down, or `null` for a pointer. */
  key: string | null;
  area: DOMRect;
}

function releasedOn({ event: down, element, area }: Press, up: PointerEvent): boolean {
  return (
    up.composedPath().includes(element) ||
    // The page reacted to the press itself, for example by opening a menu.
    down.defaultPrevented ||
    // Something that the press opened now covers the control.
    (up.clientX >= area.left &&
      up.clientX <= area.right &&
      up.clientY >= area.top &&
      up.clientY <= area.bottom)
  );
}

/**
 * Calls `onPress` each time a person presses a control with a mouse, touch, pen, keyboard or
 * assistive technology. A `click` listener misses presses: menus of many libraries open on
 * `pointerdown` or `keydown` and then no click reaches the control. The target is looked up at the
 * time of the press, so it can appear later. Returns a function that stops listening.
 */
export function listenForPress(
  target: ElementTarget,
  onPress: (event: Event, element: Element) => void,
): () => void {
  let down: Press | null = null;
  let released: Press | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const start = (event: Event, key: string | null = null): Press | null => {
    const element = findElement(target);
    const path = event.composedPath();
    const origin = path[0];
    if (!element || !path.includes(element)) return null;
    if (isElement(origin) && origin.closest(DISABLED)) return null;
    return { event, element, key, area: element.getBoundingClientRect() };
  };

  // Always reports from a timer, so that the page has handled the event by then.
  const report = (press: Press, delay: number) => {
    released = press;
    clearTimeout(timer);
    timer = setTimeout(() => {
      released = null;
      onPress(press.event, press.element);
    }, delay);
  };

  const handlers: Record<string, (event: Event) => void> = {
    pointerdown: (event) => {
      down = (event as PointerEvent).button === 0 ? start(event) : null;
    },
    pointerup: (event) => {
      const press = down;
      if (!press || press.key !== null) return;
      down = null;
      if (releasedOn(press, event as PointerEvent)) report(press, CLICK_GRACE_MS);
    },
    // The touch became a scroll.
    pointercancel: () => {
      down = null;
    },
    keydown: (event) => {
      const { key, repeat } = event as KeyboardEvent;
      const origin = event.composedPath()[0];
      if (repeat || (key !== 'Enter' && key !== ' ')) return;
      const ignored = key === 'Enter' ? `${EDITABLE}, ${SPACE_ONLY}` : EDITABLE;
      if (isElement(origin) && origin.closest(ignored)) return;
      down = start(event, key);
    },
    keyup: (event) => {
      const press = down;
      if (!press || press.key !== (event as KeyboardEvent).key) return;
      down = null;
      report(press, CLICK_GRACE_MS);
    },
    click: (event) => {
      const press = released ?? start(event);
      if (!press) return;
      down = null;
      report(press, 0);
    },
  };

  // Captures on the document, because pages stop events on their way up. A frame has its own.
  const page = findElement(target)?.ownerDocument ?? document;
  for (const type of Object.keys(handlers)) {
    page.addEventListener(type, handlers[type], true);
  }

  return () => {
    clearTimeout(timer);
    for (const type of Object.keys(handlers)) {
      page.removeEventListener(type, handlers[type], true);
    }
  };
}

import { elementAt, withAncestors } from './dom.js';
import { crossOver, fire, POINTER_ID, pressDown, type PointerPosition } from './EventDispatcher.js';

const HELD = { buttons: 1, pressure: 0.5 };

/** A press that moves. The events are those of a mouse in Chrome, in the same order. */
export interface Drag {
  /** Returns what the pointer is on now. */
  moveTo(position: PointerPosition): Element;
  /** Lets the button go and returns what the pointer is on then. */
  release(outcome?: 'drop' | 'cancel'): Element;
}

/** Puts the button down on an element, which stays the start of the drag. */
export function startDrag(element: Element, start: PointerPosition): Drag {
  const page = element.ownerDocument;
  const capture = simulateCapture(element);
  let position = start;
  /** What the pointer is on, followed by its ancestors, in case the page removes it. */
  let path = withAncestors(element);
  let captor: Element | null = null;
  const sendsMouseEvents = pressDown(element, position);

  const current = () => path.find((node) => node.isConnected) ?? page.body;

  /** Goes to the element that gets the events now: the one that holds the pointer, or the one below. */
  const update = (options: PointerEventInit): Element => {
    const from = current();
    const next = capture.holder();
    if (captor?.isConnected && captor !== next) {
      fire(captor, 'lostpointercapture', position, options);
    }
    const to = next ?? elementAt(position.clientX, position.clientY, element) ?? from;

    crossOver('pointer', from, to, position, options);
    if (next && next !== captor) fire(next, 'gotpointercapture', position, options);
    crossOver('mouse', from, to, position, { buttons: options.buttons });

    captor = next;
    path = withAncestors(to);
    return to;
  };

  return {
    moveTo(to) {
      position = to;
      const target = update(HELD);
      fire(target, 'pointermove', position, HELD);
      if (sendsMouseEvents) fire(target, 'mousemove', position, { buttons: 1 });
      return target;
    },

    release(outcome = 'drop') {
      const target = update(HELD);
      const way = withAncestors(element.isConnected ? element : null);

      if (outcome === 'cancel') {
        fire(target, 'pointercancel', position);
      } else {
        fire(target, 'pointerup', position, { button: 0 });
        if (sendsMouseEvents) fire(target, 'mouseup', position, { detail: 1 });
      }
      const held = captor;
      captor = null;
      capture.letGo();
      if (held?.isConnected) fire(held, 'lostpointercapture', position, { button: 0 });

      // The click goes to the closest element that the start and the end are both in.
      const clicked = way.find((node) => path.includes(node));
      if (outcome === 'drop' && clicked?.isConnected && !clicked.matches(':disabled')) {
        fire(clicked, 'click', position, { button: 0, detail: 1, isPrimary: false });
      }
      const below = update({ button: 0 });
      capture.remove();
      return below;
    },
  };
}

/**
 * Lets the page capture the simulated pointer. Browsers accept `setPointerCapture()` for it, but
 * forget it at once because no real button is down, so for the time of the drag the pressed element
 * and its ancestors keep it themselves.
 */
function simulateCapture(element: Element) {
  let wanted: Element | null = null;
  let isDown = true;

  const methodsOf = (node: Element) => {
    // Another pointer, such as the finger of a person, is up to the browser.
    const native = Object.getPrototypeOf(node) as Element;
    return {
      setPointerCapture(id: number) {
        if (id !== POINTER_ID) native.setPointerCapture.call(node, id);
        else if (isDown) wanted = node;
      },
      releasePointerCapture(id: number) {
        if (id !== POINTER_ID) native.releasePointerCapture.call(node, id);
        else if (wanted === node) wanted = null;
      },
      hasPointerCapture(id: number): boolean {
        return id === POINTER_ID ? wanted === node : native.hasPointerCapture.call(node, id);
      },
    };
  };

  const undo = withAncestors(element).flatMap((node) =>
    Object.entries(methodsOf(node)).map(([name, value]) => {
      const own = Object.getOwnPropertyDescriptor(node, name);
      Object.defineProperty(node, name, { configurable: true, writable: true, value });
      return () => {
        if (own) Object.defineProperty(node, name, own);
        else delete (node as unknown as Record<string, unknown>)[name];
      };
    }),
  );

  return {
    holder: () => (wanted?.isConnected ? wanted : null),
    letGo() {
      isDown = false;
      wanted = null;
    },
    remove() {
      for (const restore of undo) restore();
    },
  };
}

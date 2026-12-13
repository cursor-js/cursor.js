import { setNativeValue } from './utils.js';

/** A position in the viewport, like the one a mouse event carries. */
export interface PointerPosition {
  clientX: number;
  clientY: number;
}

/** The ancestors of an element, starting with the element itself. */
function withAncestors(element: Element | null): Element[] {
  const path: Element[] = [];
  for (let node = element; node; node = node.parentElement) path.push(node);
  return path;
}

/** Reproduces the events that Chrome fires for a real mouse, in the same order. */
export class EventDispatcher {
  static triggerMouseEvent(element: Element, eventType: string, options: MouseEventInit = {}) {
    const defaultOptions: MouseEventInit = {
      bubbles: true,
      cancelable: true,
      detail: 1,
      screenX: 0,
      screenY: 0,
      clientX: 0,
      clientY: 0,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      button: 0,
      relatedTarget: null,
    };

    const event = new MouseEvent(eventType, { ...defaultOptions, ...options });
    element.dispatchEvent(event);
  }

  static triggerInputEvent(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
    // Override React 16+ native setters
    setNativeValue(element, value);

    const inputEvent = new Event('input', { bubbles: true });
    element.dispatchEvent(inputEvent);

    const changeEvent = new Event('change', { bubbles: true });
    element.dispatchEvent(changeEvent);
  }

  /** Marks the hovered element for styles, because scripts cannot turn on the real `:hover`. */
  static toggleMimicHover(element: Element, state: boolean) {
    element.classList.toggle('actor-hover', state);
  }

  /** The middle of an element in the viewport. */
  static centerOf(element: Element): PointerPosition {
    const rect = element.getBoundingClientRect();
    return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  }

  /**
   * Moves the pointer from one element to another, where `null` is outside the page. Elements that
   * contain both are neither left nor entered.
   */
  static movePointer(from: Element | null, to: Element | null, position: PointerPosition) {
    if (from !== to) {
      const left = withAncestors(from).filter((element) => !element.contains(to));
      const entered = withAncestors(to).filter((element) => !element.contains(from));

      for (const kind of ['pointer', 'mouse']) {
        if (from) this.fire(from, `${kind}out`, position, { relatedTarget: to });
        for (const element of left) {
          this.fire(element, `${kind}leave`, position, { relatedTarget: to });
        }
        if (to) this.fire(to, `${kind}over`, position, { relatedTarget: from });
        for (const element of [...entered].reverse()) {
          this.fire(element, `${kind}enter`, position, { relatedTarget: from });
        }
      }
    }

    if (to) {
      this.fire(to, 'pointermove', position);
      this.fire(to, 'mousemove', position);
    }
  }

  /**
   * Presses the mouse button on an element and returns the function that releases it. Give the page
   * time to react in between, as a person does: menus open on the press. `release('cancel')` ends
   * the press without a click.
   */
  static press(
    element: Element,
    position: PointerPosition = this.centerOf(element),
  ): (outcome?: 'click' | 'cancel') => void {
    const allowed = this.fire(element, 'pointerdown', position, {
      button: 0,
      buttons: 1,
      pressure: 0.5,
    });
    // Browsers send no mouse events and move no focus when the page cancels pointerdown, and none
    // at all for disabled controls.
    const sendsMouseEvents = allowed && !element.matches(':disabled');

    if (sendsMouseEvents) {
      const focuses = this.fire(element, 'mousedown', position, { buttons: 1, detail: 1 });
      if (focuses) this.moveFocus(element);
    }

    return (outcome = 'click') => {
      if (outcome === 'cancel') {
        this.fire(element, 'pointercancel', position);
        return;
      }

      const target = element.isConnected ? element : element.ownerDocument.body;
      this.fire(target, 'pointerup', position, { button: 0 });
      if (sendsMouseEvents) this.fire(target, 'mouseup', position, { detail: 1 });
      if (target === element && !element.matches(':disabled')) {
        this.fire(element, 'click', position, { button: 0, detail: 1, isPrimary: false });
      }
    };
  }

  /** Moves onto an element and clicks it at once. */
  static click(element: Element) {
    this.movePointer(null, element, this.centerOf(element));
    this.press(element)();
  }

  /** Focuses the closest element that can have focus, or takes focus away when there is none. */
  private static moveFocus(element: Element) {
    const { ownerDocument } = element;

    for (const candidate of withAncestors(element)) {
      (candidate as HTMLElement).focus?.({ preventScroll: true });
      if (ownerDocument.activeElement === candidate) return;
    }

    (ownerDocument.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Dispatches an event and returns `false` when the page cancelled it. */
  private static fire(
    element: Element,
    type: string,
    position: PointerPosition,
    options: PointerEventInit = {},
  ): boolean {
    const reachesAncestors = !/(enter|leave)$/.test(type);
    const init: PointerEventInit = {
      bubbles: reachesAncestors,
      cancelable: reachesAncestors && type !== 'pointercancel',
      composed: reachesAncestors,
      screenX: window.screenX + position.clientX,
      screenY: window.screenY + position.clientY,
      ...position,
      ...options,
    };

    // A click is a PointerEvent too.
    const isPointerEvent = type.startsWith('pointer') || type === 'click';
    const event =
      isPointerEvent && typeof PointerEvent === 'function'
        ? new PointerEvent(type, {
            button: -1, // No button changed
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            ...init,
          })
        : new MouseEvent(type, init);

    return element.dispatchEvent(event);
  }
}

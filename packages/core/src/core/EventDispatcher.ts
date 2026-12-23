import { frameOffset, windowOf, withAncestors } from './dom.js';
import { setNativeValue } from './utils.js';

/** A position in the window of the page, like the one a mouse event carries. */
export interface PointerPosition {
  clientX: number;
  clientY: number;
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

  /** Announces a character that is about to be written. Returns `false` when the page refuses it. */
  static triggerBeforeInput(element: Element, data: string): boolean {
    const init = { bubbles: true, cancelable: true, composed: true, inputType: 'insertText', data };
    return element.dispatchEvent(new (windowOf(element).InputEvent)('beforeinput', init));
  }

  /** Sets the value of a field and tells the page. `data` is the character that was typed. */
  static triggerInputEvent(
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string,
    data?: string,
  ) {
    // Override React 16+ native setters
    setNativeValue(element, value);

    const inputEvent =
      data === undefined
        ? new Event('input', { bubbles: true })
        : new (windowOf(element).InputEvent)('input', {
            bubbles: true,
            composed: true,
            inputType: 'insertText',
            data,
          });
    element.dispatchEvent(inputEvent);

    const changeEvent = new Event('change', { bubbles: true });
    element.dispatchEvent(changeEvent);
  }

  /** Marks the hovered element for styles, because scripts cannot turn on the real `:hover`. */
  static toggleMimicHover(element: Element, state: boolean) {
    element.classList.toggle('actor-hover', state);
  }

  /** The middle of an element in the window. */
  static centerOf(element: Element): PointerPosition {
    const rect = element.getBoundingClientRect();
    const { x, y } = frameOffset(element);
    return { clientX: x + rect.left + rect.width / 2, clientY: y + rect.top + rect.height / 2 };
  }

  /**
   * Moves the pointer from one element to another, where `null` is outside the page. Elements that
   * contain both are neither left nor entered.
   */
  static movePointer(from: Element | null, to: Element | null, position: PointerPosition) {
    if (from !== to) {
      const wayOut = withAncestors(from);
      const wayIn = withAncestors(to);
      const left = wayOut.filter((element) => !wayIn.includes(element));
      const entered = wayIn.filter((element) => !wayOut.includes(element));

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
    for (const candidate of withAncestors(element)) {
      (candidate as HTMLElement).focus?.({ preventScroll: true });
      // For the document, focus in a shadow root is on the host. The root itself knows better.
      if ((candidate.getRootNode() as Document | ShadowRoot).activeElement === candidate) return;
    }

    (element.ownerDocument.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Dispatches an event and returns `false` when the page cancelled it. */
  private static fire(
    element: Element,
    type: string,
    position: PointerPosition,
    options: PointerEventInit = {},
  ): boolean {
    const reachesAncestors = !/(enter|leave)$/.test(type);
    const view = windowOf(element);
    const offset = frameOffset(element);
    const init: PointerEventInit = {
      bubbles: reachesAncestors,
      cancelable: reachesAncestors && type !== 'pointercancel',
      composed: reachesAncestors,
      screenX: window.screenX + position.clientX,
      screenY: window.screenY + position.clientY,
      clientX: position.clientX - offset.x,
      clientY: position.clientY - offset.y,
      ...options,
    };

    // A click is a PointerEvent too.
    const isPointerEvent = type.startsWith('pointer') || type === 'click';
    const event =
      isPointerEvent && typeof view.PointerEvent === 'function'
        ? new view.PointerEvent(type, {
            button: -1, // No button changed
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
            ...init,
          })
        : new view.MouseEvent(type, init);

    return element.dispatchEvent(event);
  }
}

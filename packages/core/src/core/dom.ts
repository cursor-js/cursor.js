/** Whether a value is an element, also one of another window, which has classes of its own. */
export function isElement(value: unknown): value is Element {
  return value instanceof Element || (value as Node | null | undefined)?.nodeType === 1;
}

/** The parent of an element. At the top of a shadow root it is the host. */
export function parentOf(element: Element): Element | null {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  // The root of a removed element can be a link, whose `host` is the name of a server.
  return root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? ((root as ShadowRoot).host ?? null) : null;
}

/** The ancestors of an element, starting with the element itself. */
export function withAncestors(element: Element | null): Element[] {
  const path: Element[] = [];
  for (let node = element; node; node = parentOf(node)) path.push(node);
  return path;
}

/** The window whose classes an element and its events belong to. */
export function windowOf(element: Element): Window & typeof globalThis {
  const { ownerDocument } = element;
  return ownerDocument === document ? window : (ownerDocument.defaultView ?? window);
}

/** How far the window of an element is from this one: more than 0 for an element in a frame. */
export function frameOffset(element: Element): { x: number; y: number } {
  const offset = { x: 0, y: 0 };
  let view: Window = windowOf(element);

  while (view !== window && view.frameElement) {
    const frame = view.frameElement;
    const { left, top } = frame.getBoundingClientRect();
    offset.x += left + frame.clientLeft;
    offset.y += top + frame.clientTop;
    view = view.parent;
  }
  return offset;
}

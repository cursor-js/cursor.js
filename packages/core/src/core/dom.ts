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

/**
 * The box whose middle the cursor points at. The parts of a link that wraps are on several lines,
 * and the middle of all of them can be beside each one. Then the largest part counts.
 */
export function boxToPointAt(element: Element): DOMRect {
  const box = element.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const parts = Array.from(element.getClientRects()).filter(
    ({ width, height }) => width > 0 && height > 0,
  );
  const isOnPart = parts.some(
    ({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom,
  );
  if (parts.length === 0 || isOnPart) return box;
  return parts.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
}

/**
 * The innermost element at a position in this window, where a mouse would touch it. Looks into
 * shadow roots and frames of the same origin; a closed root is only known when `near` is in it.
 * `null` where the browser cannot tell, such as outside the window and in jsdom.
 */
export function elementAt(x: number, y: number, near: Element): Element | null {
  let root: Document | ShadowRoot = document;
  let found: Element | null = null;

  for (;;) {
    const hit: Element | null = root.elementFromPoint?.(x, y) ?? null;
    // A shadow root answers with its host when none of its own elements is there.
    if (!hit || hit.getRootNode() !== root) return found;
    found = hit;

    const page: Document | null | undefined = (hit as HTMLIFrameElement).contentDocument;
    if (page) {
      const { left, top } = hit.getBoundingClientRect();
      x -= left + hit.clientLeft;
      y -= top + hit.clientTop;
      root = page;
      continue;
    }

    const inner: ShadowRoot | undefined = hit.shadowRoot ?? rootOf(hit, near);
    if (!inner) return found;
    root = inner;
  }
}

/** The shadow root of a host that an element is in. */
function rootOf(host: Element, inside: Element): ShadowRoot | undefined {
  return withAncestors(inside)
    .map((element) => element.getRootNode() as ShadowRoot)
    .find((root) => root.host === host);
}

/** The element that has the focus, also when it is in a shadow root or a frame. */
export function focusedElement(): Element {
  let focused: Element = document.activeElement ?? document.body;
  for (;;) {
    const root = (focused as HTMLIFrameElement).contentDocument ?? focused.shadowRoot;
    if (!root?.activeElement) return focused;
    focused = root.activeElement;
  }
}

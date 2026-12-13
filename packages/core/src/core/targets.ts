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

/** All elements that a target stands for. */
export function findElements(target: string | Element): Element[] {
  return typeof target === 'string' ? Array.from(document.querySelectorAll(target)) : [target];
}

/**
 * Resolves a target. Of several matches the first visible one wins, because apps often keep hidden
 * tabs and panels in the page. Without a visible match it is the first one.
 */
export function findElement(target: string | Element): Element | null {
  const matches = findElements(target);
  if (matches.length < 2) return matches[0] ?? null;
  return matches.find(isVisible) ?? matches[0];
}

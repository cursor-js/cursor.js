function isVisible(element: Element): boolean {
  return (
    Array.from(element.getClientRects()).some((rect) => rect.width > 0 && rect.height > 0) &&
    !element.closest('[inert]') &&
    getComputedStyle(element).visibility === 'visible'
  );
}

/**
 * Resolves a target. Of several matches the first visible one wins, because apps often keep hidden
 * tabs and panels in the page. Without a visible match it is the first one.
 */
export function findElement(target: string | Element): Element | null {
  if (typeof target !== 'string') return target;

  const matches = Array.from(document.querySelectorAll(target));
  if (matches.length < 2) return matches[0] ?? null;
  return matches.find(isVisible) ?? matches[0];
}

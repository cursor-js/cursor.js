/** Steps of 1%, so that a change is also noticed while a panel hides a part of the element. */
const THRESHOLDS = Array.from({ length: 101 }, (_, i) => i / 100);

/**
 * Calls `onMove` when an element gets another place or size for any reason, such as a layout change
 * or an animation. Nothing runs while it stays the same. Returns a function that stops.
 */
export function observeMovement(element: Element, onMove: () => void): () => void {
  if (typeof IntersectionObserver !== 'function' || typeof ResizeObserver !== 'function') {
    return () => {};
  }

  let place: IntersectionObserver | null = null;

  // The area of this observer is cut down to the box of the element. It reports as soon as a part
  // of the element leaves that area, and then a new one watches the new box.
  const watchPlace = () => {
    place?.disconnect();
    place = null;

    const box = element.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return; // Hidden; the size tells when it is back

    const { clientWidth, clientHeight } = document.documentElement;
    const rootMargin = [box.top, clientWidth - box.right, clientHeight - box.bottom, box.left]
      .map((distance) => `${-Math.floor(distance)}px`)
      .join(' ');
    let isFirstReport = true;

    place = new IntersectionObserver(
      () => {
        const now = element.getBoundingClientRect();
        const isSame =
          now.left === box.left &&
          now.top === box.top &&
          now.width === box.width &&
          now.height === box.height;
        // Every observer reports once when it starts.
        const isNews = !isFirstReport || !isSame;
        isFirstReport = false;
        if (!isNews) return;

        onMove();
        watchPlace();
      },
      { root: document, rootMargin, threshold: THRESHOLDS },
    );
    place.observe(element);
  };

  const size = new ResizeObserver(() => {
    onMove();
    watchPlace();
  });

  watchPlace();
  size.observe(element);

  return () => {
    place?.disconnect();
    size.disconnect();
  };
}

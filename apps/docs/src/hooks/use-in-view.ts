import { useEffect, useState, type RefObject } from 'react';

/** Whether an element is in the window. `false` until the browser has looked. */
export function useInView(ref: RefObject<Element | null>, threshold = 0) {
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting && entry.intersectionRatio >= threshold),
      { threshold: [0, threshold] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return isInView;
}

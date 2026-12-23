import type { Cursor } from '@cursor.js/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { resident } from './resident';
import { createTour } from './tour';

/** The narrated tour. It has the page for itself: the other cursor goes away until it is over. */
export function useTour(reset: () => void) {
  const [isTouring, setIsTouring] = useState(false);
  const running = useRef<Cursor | null>(null);

  const stop = useCallback(() => {
    running.current?.destroy();
    running.current = null;
    resident.comeBack();
    setIsTouring(false);
  }, []);

  const toggle = (startPoint: Element) => {
    if (running.current) {
      stop();
      return;
    }

    resident.goAway();
    const tour = createTour({ startPoint, onStart: reset });
    running.current = tour;
    setIsTouring(true);

    const end = () => {
      if (running.current === tour) stop();
    };
    tour.finished.then(end, end);
  };

  // Leaving the page ends the tour, and the resident cursor starts anew the next time.
  useEffect(() => stop, [stop]);

  return { isTouring, toggle };
}

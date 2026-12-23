import type { Cursor, CursorPoint } from '@cursor.js/core';
import { useEffect, useState, type RefObject } from 'react';

/** How far outside the window a cursor starts that comes from another part of the page. */
const OUTSIDE = 60;

/**
 * The second cursor of the home page. Only one is there at a time: when the visitor scrolls on, it
 * leaves the scene it is in and comes flying into the next one from where it was.
 */
class Resident {
  private cursor: Cursor | null = null;
  private scene: string | null = null;
  private place: CursorPoint | null = null;
  private isAway = false;

  /** The cursor in a scene. Comes over if it is somewhere else, and `null` while it is away. */
  join(scene: string, create: (startPoint: CursorPoint | null) => Cursor): Cursor | null {
    if (this.isAway) return null;
    if (this.scene === scene && this.cursor) return this.cursor;

    this.leave();
    this.scene = scene;
    this.cursor = create(this.entrance());
    return this.cursor;
  }

  /** Stops what it is doing in a scene, or anywhere. */
  leave(scene = this.scene) {
    if (!this.cursor || scene !== this.scene) return;
    const { x, y } = this.cursor.cursor;
    this.place = { x, y };
    this.cursor.destroy();
    this.cursor = null;
    this.scene = null;
  }

  /** Keeps it out of every scene, so that the tour has the page for itself. */
  goAway() {
    this.leave();
    this.isAway = true;
  }

  /** Forgets where it was, too. */
  comeBack() {
    this.leave();
    this.isAway = false;
    this.place = null;
  }

  private entrance(): CursorPoint | null {
    if (!this.place) return null;
    const { scrollX, scrollY, innerWidth, innerHeight } = window;
    return {
      x: Math.min(Math.max(this.place.x, scrollX), scrollX + innerWidth),
      y: Math.min(Math.max(this.place.y, scrollY - OUTSIDE), scrollY + innerHeight + OUTSIDE),
    };
  }
}

export const resident = new Resident();

/** Whether a section is the one in the middle of the window. Waits until the scrolling calms. */
export function useIsCurrent(section: RefObject<Element | null>) {
  const [isCurrent, setIsCurrent] = useState(false);

  useEffect(() => {
    if (!section.current) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        timer = window.setTimeout(
          () => setIsCurrent(entry.isIntersecting),
          entry.isIntersecting ? 250 : 0,
        );
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    observer.observe(section.current);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [section]);

  return isCurrent;
}

/** Whether things may start to move without being asked. */
export const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

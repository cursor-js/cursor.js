import { cursorTypeFor } from '@cursor.js/core';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useDelayRender } from 'remotion';

/** Where a target is, in pixels of the composition. */
export interface Spot {
  x: number;
  y: number;
  type: string;
  box: { left: number; top: number; right: number; bottom: number } | null;
}

/** The handles of all stages, so that two of them do not wait for each other. */
const ownHandles = new Set<number>();

/** Whether fonts, images and data have arrived, so that the layout is final. */
function isLayoutFinal(): boolean {
  const { remotion_delayRenderHandles: handles = [] } = window as {
    remotion_delayRenderHandles?: number[];
  };
  return handles.every((handle) => ownHandles.has(handle)) && document.fonts?.status !== 'loading';
}

function measure(stage: HTMLElement, selector: string): Spot | null {
  // Not querySelector(): with the same id twice in the page, jsdom finds only the first one.
  const [element] = stage.querySelectorAll(selector);
  if (!element) return null;

  const outer = stage.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  // The Player and the Studio show the composition smaller than it is.
  const scale = stage.offsetWidth > 0 ? outer.width / stage.offsetWidth : 1;
  const left = (inner.left - outer.left) / scale;
  const top = (inner.top - outer.top) / scale;
  const width = inner.width / scale;
  const height = inner.height / scale;

  return {
    x: left + width / 2,
    y: top + height / 2,
    type: cursorTypeFor(element),
    box: { left, top, right: left + width, bottom: top + height },
  };
}

interface MeasureProps {
  selector: string;
  frame: number;
  /** `isFinal` is `false` while fonts or images can still change the layout. */
  onMeasure: (spot: Spot, isFinal: boolean) => void;
  /** Renders the content of the stage into an invisible copy. */
  children: (ref: (element: HTMLElement | null) => void) => ReactNode;
}

/** Looks up a target in an invisible copy of the content, and holds the render until it is done. */
export function Measure({ selector, frame, onMeasure, children }: MeasureProps) {
  const { delayRender, continueRender } = useDelayRender();
  const stage = useRef<HTMLElement | null>(null);
  const report = useRef(onMeasure);
  const [isMissing, setIsMissing] = useState(false);

  useLayoutEffect(() => {
    report.current = onMeasure;
  });

  useLayoutEffect(() => {
    const handle = delayRender(`cursor.js looks for ${selector} at frame ${frame}`);
    ownHandles.add(handle);

    const look = (isFinal: boolean) => {
      const spot = stage.current && measure(stage.current, selector);
      if (spot) report.current(spot, isFinal);
      else if (isFinal) setIsMissing(true);
    };

    let animationFrame = 0;
    const waitForLayout = () => {
      if (isLayoutFinal()) look(true);
      else animationFrame = requestAnimationFrame(waitForLayout);
    };

    look(false);
    animationFrame = requestAnimationFrame(waitForLayout);

    // The stage removes this component in the same update that shows the cursor at its place.
    return () => {
      cancelAnimationFrame(animationFrame);
      ownHandles.delete(handle);
      continueRender(handle);
    };
  }, [selector, frame, delayRender, continueRender]);

  if (isMissing) {
    throw new Error(
      `<CursorStage> found no element for "${selector}" at frame ${frame}, when the cursor arrives there.`,
    );
  }

  return children((element) => {
    stage.current = element;
  });
}

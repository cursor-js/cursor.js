import {
  createHumanPath,
  defaultTheme,
  type ThemeCursorItem,
  type ThemePack,
} from '@cursor.js/core';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Freeze, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { Measure, type Spot } from './measure.js';
import type { CursorScript, Place, Press } from './script.js';
import { StageContext } from './useCursor.js';

export interface CursorRippleOptions {
  /** @default 'rgba(0, 0, 0, 0.3)' */
  color?: string;
  /**
   * Diameter in pixels, multiplied by the size of the cursor.
   * @default 50
   */
  size?: number;
  /**
   * Milliseconds until the ripple is gone.
   * @default 600
   */
  duration?: number;
}

export interface CursorStageProps {
  /** What the cursor does. Create it once, outside of the component or with `useMemo()`. */
  script: CursorScript;
  /**
   * How the cursor looks. Takes the same items as `ThemePlugin`, for example from
   * `@cursor.js/plugins/cursors`.
   */
  theme?: Partial<ThemePack>;
  /** Scale of the cursor. Default: 1 for every 540 pixels of the shorter side of the video. */
  size?: number;
  /**
   * The circle that a click leaves. `false` turns it off.
   * @default true
   */
  ripple?: boolean | CursorRippleOptions;
  /** Replaces the bubble of `say()`. */
  renderSaying?: (text: string) => ReactNode;
  className?: string;
  style?: CSSProperties;
  /** The interface that the cursor uses. It renders again, invisibly, to find the targets. */
  children?: ReactNode;
}

/** Like `<AbsoluteFill>`, which would add every layer to the timeline of the Studio. */
const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
};

const PRESSED_SCALE = 0.82;
const PRESS_DOWN_MS = 70;
const PRESS_UP_MS = 110;
const SAYING_FADE_MS = 160;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** Provides the time of the stage. It is a component of its own to read a frozen frame as well. */
function StageTime({ script, children }: { script: CursorScript; children: ReactNode }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const value = useMemo(() => ({ script, fps, ms: (frame * 1000) / fps }), [script, fps, frame]);
  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

/** Finds where the places of the script are, at the moment the cursor arrives there. */
function useSpots(
  script: CursorScript,
  needed: number[],
  renderCopy: (ref: (element: HTMLElement | null) => void) => ReactNode,
) {
  const { fps, width, height, durationInFrames, props } = useVideoConfig();
  const [measured, setMeasured] = useState<Record<number, { spot: Spot; isFinal: boolean }>>({});

  // Measure again when something changed that the layout can depend on.
  const [basis, setBasis] = useState({ script, props });
  if (basis.script !== script || basis.props !== props) {
    setBasis({ script, props });
    setMeasured({});
  }

  const spotOf = (index: number): Spot | null => {
    const { target } = script.places[index];
    if (typeof target === 'string') return measured[index]?.spot ?? null;
    const { x, y } = target ?? { x: width / 2, y: height / 2 };
    return { x, y, type: 'default', box: null };
  };

  const frameOf = ({ arrivesAt }: Place) =>
    Math.min(Math.ceil((arrivesAt * fps) / 1000 - 1e-6), durationInFrames - 1);

  const copies = needed.map((index) => {
    const place = script.places[index];
    if (typeof place.target !== 'string' || measured[index]?.isFinal) return null;

    return (
      <Freeze key={index} frame={frameOf(place)}>
        <Measure
          selector={place.target}
          frame={frameOf(place)}
          onMeasure={(spot, isFinal) =>
            // Only the places in use are kept, so that a preview looks again after a seek.
            setMeasured((current) => ({
              ...Object.fromEntries(needed.map((key) => [key, current[key]]).filter(([, v]) => v)),
              [index]: { spot, isFinal },
            }))
          }
        >
          {renderCopy}
        </Measure>
      </Freeze>
    );
  });

  return { spotOf, copies };
}

function Glyph({ item }: { item: ThemeCursorItem }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current) item.onStateChange?.(ref.current, {});
  }, [item]);

  const { hotspot } = item;
  const offset =
    typeof hotspot === 'object'
      ? `translate(${-hotspot.x}px, ${-hotspot.y}px)`
      : hotspot === 'center'
        ? 'translate(-50%, -50%)'
        : undefined;

  return (
    <div
      ref={ref}
      style={{ position: 'absolute', width: 'max-content', lineHeight: 0, transform: offset }}
      dangerouslySetInnerHTML={{ __html: item.html }}
    />
  );
}

function pressDepth(presses: readonly Press[], ms: number): number {
  return Math.max(
    0,
    ...presses.map(({ downAt, upAt }) =>
      Math.min(clamp((ms - downAt) / PRESS_DOWN_MS), 1 - clamp((ms - upAt) / PRESS_UP_MS)),
    ),
  );
}

const isInside = ({ box }: Spot, x: number, y: number) =>
  box !== null && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

/**
 * Shows a cursor above its children that follows a script. The picture depends on nothing but the
 * frame, so it renders the same in the Player, in the Studio and in parallel on a server.
 */
export function CursorStage({
  script,
  theme,
  size,
  ripple = true,
  renderSaying,
  className,
  style,
  children,
}: CursorStageProps) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ms = (frame * 1000) / fps;
  const scale = size ?? Math.min(width, height) / 540;

  const moment = script.at(ms);
  const rippleOptions = {
    color: 'rgba(0, 0, 0, 0.3)',
    size: 50,
    duration: 600,
    ...(typeof ripple === 'object' ? ripple : {}),
  };
  const ripples = ripple
    ? script.presses.filter(({ upAt }) => upAt <= ms && ms < upAt + rippleOptions.duration)
    : [];

  const renderCopy = useCallback(
    (ref: (element: HTMLElement | null) => void) => (
      <StageTime script={script}>
        <div
          ref={ref}
          aria-hidden
          className={className}
          style={{ ...FILL, ...style, opacity: 0, pointerEvents: 'none', zIndex: -1 }}
        >
          {children}
        </div>
      </StageTime>
    ),
    [script, className, style, children],
  );
  const needed = [...new Set([moment.from, moment.to, ...ripples.map(({ place }) => place)])];
  const { spotOf, copies } = useSpots(script, needed, renderCopy);

  const from = spotOf(moment.from);
  const to = spotOf(moment.to);
  let cursor: { x: number; y: number; type: string } | null = null;

  if (from && to) {
    const path = createHumanPath(from.x, from.y, to.x, to.y, seededRandom(script, moment.to));
    const { x, y } = moment.progress < 1 ? path(moment.progress) : to;
    const under = [to, from].find((spot) => isInside(spot, x, y));
    cursor = { x, y, type: under?.type ?? 'default' };
  }

  const pack: Partial<ThemePack> = { ...defaultTheme, ...theme };

  return (
    <div style={FILL}>
      <StageTime script={script}>
        <div className={className} style={{ ...FILL, ...style }}>
          {children}
        </div>
      </StageTime>
      {copies}
      <div style={{ ...FILL, pointerEvents: 'none' }}>
        {ripples.map((press) => {
          const spot = spotOf(press.place);
          const progress = (ms - press.upAt) / rippleOptions.duration;
          return (
            spot && (
              <div
                key={press.upAt}
                style={{
                  position: 'absolute',
                  left: spot.x,
                  top: spot.y,
                  width: rippleOptions.size * scale,
                  height: rippleOptions.size * scale,
                  borderRadius: '50%',
                  background: rippleOptions.color,
                  opacity: 1 - progress,
                  transform: `translate(-50%, -50%) scale(${1 - (1 - progress) ** 3})`,
                }}
              />
            )
          );
        })}
        {cursor && (
          <div
            data-cursor-type={cursor.type}
            style={{
              position: 'absolute',
              width: 0,
              height: 0,
              transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${
                scale * (1 - (1 - PRESSED_SCALE) * pressDepth(script.presses, ms))
              })`,
              transformOrigin: '0 0',
            }}
          >
            <Glyph item={pack[cursor.type] ?? defaultTheme.default} />
          </div>
        )}
        {cursor && moment.saying && (
          <div
            style={{
              position: 'absolute',
              ...(cursor.x < width * 0.6
                ? { left: cursor.x + 26 * scale }
                : { right: width - cursor.x + 14 * scale }),
              ...(cursor.y < height * 0.75
                ? { top: cursor.y + 30 * scale }
                : { bottom: height - cursor.y + 10 * scale }),
              maxWidth: 300 * scale,
              opacity: Math.min(
                clamp((ms - moment.saying.startsAt) / SAYING_FADE_MS),
                clamp((moment.saying.endsAt - ms) / SAYING_FADE_MS),
              ),
            }}
          >
            {renderSaying ? (
              renderSaying(moment.saying.text)
            ) : (
              <div
                style={{
                  padding: `${10 * scale}px ${16 * scale}px`,
                  borderRadius: 16 * scale,
                  background: 'rgba(0, 0, 0, 0.85)',
                  color: 'white',
                  font: `${15 * scale}px / 1.4 sans-serif`,
                  textWrap: 'pretty',
                }}
              >
                {moment.saying.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The same numbers for the same move, in every browser tab that renders a part of the video. */
function seededRandom(script: CursorScript, move: number): () => number {
  let count = 0;
  return () => random(`${script.seed}-move-${move}-${count++}`);
}

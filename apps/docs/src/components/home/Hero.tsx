import type { Cursor, CursorPoint } from '@cursor.js/core';
import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { Board } from './Board';
import { CopyCommand } from './CopyCommand';
import { createCursor, CURSOR_SIZE } from './create-cursor';
import { chooseCell, considerCell, EMPTY, freeCells, winningLine, type Player } from './game';
import { HandPlugin } from './HandPlugin';
import { prefersCalm, resident, useIsCurrent } from './resident';
import { click, draw, hover, perform, say, type Step } from './steps';

const SCENE = 'game';

/** The height of the arrow at size 1. */
const ARROW_HEIGHT = 30;

const VERDICT = { you: 'You got me.', cursor: 'Got you.', nobody: 'A draw. Again?' };

export function Hero({
  isTouring,
  onTour,
}: {
  isTouring: boolean;
  onTour: (glyph: Element) => void;
}) {
  const [round, setRound] = useState(0);
  const [cells, setCells] = useState(EMPTY);
  // Nobody's turn while the cursor draws its mark.
  const [turn, setTurn] = useState<Player | null>('cursor');
  const [score, setScore] = useState({ you: 0, cursor: 0 });
  const [running, setRunning] = useState<string | null>(null);
  const [hasTakenOff, setHasTakenOff] = useState(false);

  const section = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const glyph = useRef<SVGSVGElement>(null);
  const keyboardCell = useRef<HTMLElement>(null);
  const isCurrent = useIsCurrent(section) && !isTouring;
  // The cursor would scroll the page to a cell that is not in the window.
  const canPlay = useInView(board, 0.95) && isCurrent;

  const line = winningLine(cells);
  const isOver = line !== undefined || freeCells(cells).length === 0;

  const join = useCallback(
    () =>
      resident.join(SCENE, (startPoint) => {
        setHasTakenOff(true);
        return createPlayer(startPoint, glyph.current);
      }),
    [],
  );

  const act = useCallback((cursor: Cursor, steps: Step[]) => {
    perform(cursor, steps, (index) => setRunning(steps[index].code));
    return cursor.do(() => setRunning(null));
  }, []);

  const pick = (index: number, event: MouseEvent<HTMLElement>) => {
    // Clicks of the cursor are not trusted by the browser. Here that tells the two players apart.
    const player: Player = event.nativeEvent.isTrusted ? 'you' : 'cursor';
    if (player === 'you') {
      // The keyboard gives a click no detail.
      keyboardCell.current = event.detail === 0 ? event.currentTarget : null;
    } else {
      // A press moves the focus. Someone who plays with the keyboard gets it back.
      event.currentTarget.blur();
      keyboardCell.current?.focus({ preventScroll: true });
    }
    if (isOver || player !== turn || cells[index]) return;

    const next = cells.map((owner, i) => (i === index ? player : owner));
    setCells(next);
    if (winningLine(next)) setScore((before) => ({ ...before, [player]: before[player] + 1 }));
    setTurn(player === 'you' ? 'cursor' : null);
  };

  const startAgain = (event?: MouseEvent) => {
    // The visitor was faster than the cursor, which has the same in mind.
    if (event?.nativeEvent.isTrusted) resident.leave(SCENE);
    setRunning(null);
    setCells(EMPTY);
    setRound(round + 1);
    setTurn(round % 2 === 0 ? 'you' : 'cursor');
  };

  // The cursor thinks, looks around, clicks a cell and draws its circle.
  useEffect(() => {
    if (!canPlay || isOver || turn !== 'cursor') return;
    const isFirst = round === 0 && freeCells(cells).length === 9;
    const timer = window.setTimeout(
      () => {
        // Someone who prefers less motion makes the first move.
        const cursor = isFirst && prefersCalm() ? null : join();
        if (!cursor) {
          setTurn('you');
          return;
        }
        const cell = chooseCell(cells);
        const other = considerCell(cells, cell);
        act(cursor, [
          ...(other === undefined || isFirst ? [] : [hover(`#cell-${other}`)]),
          click(`#cell-${cell}`),
          draw(`#mark-${cell}`),
        ]).do(() => setTurn('you'));
        if (isFirst) act(cursor, [say('Your move.', 2600)]);
      },
      isFirst ? 700 : 260,
    );
    return () => window.clearTimeout(timer);
  }, [canPlay, isOver, turn, cells, round, join, act]);

  // After the game it draws the line if it won, and starts another one if nobody else does.
  useEffect(() => {
    if (!canPlay || !isOver) return;
    const winner = line ? cells[line[0]]! : null;
    const cursor = join();
    if (!cursor) return;
    act(cursor.wait(winner === 'cursor' ? 350 : 500), [
      ...(winner === 'cursor' ? [draw('#strike', 450)] : []),
      say(VERDICT[winner ?? 'nobody'], 1900),
    ]);
    act(cursor.wait(2600), [click('#new-game')]);
    // The marks do not change any more once the game is over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canPlay, isOver, join, act]);

  // It gets restless when you take your time.
  useEffect(() => {
    if (!canPlay || isOver || turn !== 'you' || prefersCalm()) return;
    const timer = window.setTimeout(() => {
      const free = freeCells(cells);
      const cursor = join();
      if (cursor)
        act(cursor, [hover(`#cell-${free[free.length >> 1]}`), say('This one is free.', 2200)]);
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [canPlay, isOver, turn, cells, join, act]);

  // It lets go when the visitor scrolls on, or it would pull the page back to its next cell. A mark
  // that it was drawing is simply there.
  const mustGo = !isCurrent || (!canPlay && running !== null);
  useEffect(() => {
    if (!mustGo) return;
    resident.leave(SCENE);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRunning(null);
    setTurn((before) => before ?? 'you');
    for (const line of board.current?.querySelectorAll<SVGPathElement>('.home-o path') ?? []) {
      line.style.strokeDashoffset = '0';
    }
  }, [mustGo]);

  return (
    <section ref={section} className="home-field">
      <div className="home-hero home-wrap">
        <div className="home-hero-copy">
          <h1 id="hero-title" className="home-headline w-fit">
            Give your page a second{' '}
            <span className="whitespace-nowrap">
              cursor
              <svg
                ref={glyph}
                viewBox="0 0 26 30"
                aria-hidden="true"
                className="home-glyph"
                data-gone={hasTakenOff || isTouring ? '' : undefined}
              >
                <path d="M24.9062 17.8506L14.3359 21.5273L14.2256 21.5664L14.1436 21.6494L6.91113 28.9932L0.762695 1.13574L24.9062 17.8506Z" />
              </svg>
            </span>
          </h1>
        </div>

        <div className="home-hero-game">
          <div className="flex items-end justify-between gap-4 font-bold">
            <p>
              You <span className="home-score">{score.you}</span>
            </p>
            <button
              id="new-game"
              type="button"
              onClick={startAgain}
              className={`home-link ${isOver ? '' : 'invisible'}`}
            >
              New game
            </button>
            <p>
              <span className="home-score">{score.cursor}</span> cursor.js
            </p>
          </div>
          <div ref={board}>
            <Board
              key={round}
              cells={cells}
              line={line}
              isYourTurn={turn === 'you' && !isOver}
              onPick={pick}
            />
          </div>
          <p className="home-running" data-running={running ? '' : undefined}>
            <code>{running ? `cursor${running}` : turn === 'you' ? 'Your move' : 'cursor'}</code>
          </p>
        </div>

        <div className="home-hero-more">
          <p className="max-w-[32rem] text-lg leading-relaxed xl:text-xl">
            You just met it. cursor.js moves, clicks, types and draws on your real page, next to the
            visitor. Use it for product demos, for tours, and to show what an AI agent is doing.
          </p>
          <div className="mt-7 max-w-md">
            <CopyCommand command="npm install @cursor.js/core" />
            <p className="mt-3">
              Does an agent write your code?{' '}
              <a href="#agent" className="home-link whitespace-nowrap">
                Give it the skill
              </a>
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to="/docs/$"
              params={{ _splat: 'installation' }}
              className="home-button inline-flex h-13 items-center px-7"
            >
              Read the docs
            </Link>
            <button
              type="button"
              onClick={() => glyph.current && onTour(glyph.current)}
              className="home-link"
            >
              {isTouring ? 'Stop the tour' : 'Take the tour, with sound'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function createPlayer(startPoint: CursorPoint | null, glyph: Element | null): Cursor {
  // The first time it is the big arrow at the end of the headline.
  const box = !startPoint && glyph ? glyph.getBoundingClientRect() : null;
  const scale = box ? box.height / ARROW_HEIGHT : 1;

  const cursor = createCursor({
    size: scale === 1 ? undefined : scale,
    startPoint: box
      ? {
          x: box.left + window.scrollX + 0.76 * scale,
          y: box.top + window.scrollY + 1.14 * scale,
        }
      : startPoint,
    plugins: [new HandPlugin()],
  });

  // Beside the steps, so that it shrinks while it flies.
  if (scale > 1) cursor.do(() => shrink(cursor, scale));
  return cursor;
}

function shrink(cursor: Cursor, from: number) {
  const start = performance.now();
  const frame = (now: number) => {
    const progress = Math.min(1, Math.max(0, (now - start) / 750));
    cursor.cursor.setSize(from + (CURSOR_SIZE - from) * (1 - (1 - progress) ** 3));
    if (progress < 1 && cursor.cursor.el.isConnected) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

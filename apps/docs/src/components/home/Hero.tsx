import type { Cursor } from '@cursor.js/core';
import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { CopyCommand } from './CopyCommand';
import { createHeroCursor, HERO_STEPS } from './hero-script';
import { TodoApp } from './TodoApp';
import { createTour } from './tour';
import { useTodos } from './use-todos';

type Show = 'script' | 'tour';

export function Hero() {
  const app = useTodos();
  const [show, setShow] = useState<Show | null>(null);
  const [step, setStep] = useState<number | null>(null);

  const stage = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const glyph = useRef<SVGSVGElement>(null);
  const canvas = useRef<SVGSVGElement>(null);
  const cursor = useRef<Cursor | null>(null);
  const isInView = useInView(stage, 0.3);

  const stop = useCallback(() => {
    cursor.current?.destroy();
    cursor.current = null;
    setShow(null);
    setStep(null);
  }, []);

  const { reset } = app;
  const start = useCallback(
    (next: Show) => {
      if (!glyph.current || !canvas.current) return;
      stop();
      canvas.current.replaceChildren();
      reset();

      const running =
        next === 'script'
          ? createHeroCursor({ glyph: glyph.current, canvas: canvas.current, onStep: setStep })
          : createTour({ startPoint: glyph.current, onStart: reset });
      cursor.current = running;
      setShow(next);

      const end = () => {
        if (cursor.current === running) stop();
      };
      running.finished.then(end, end);
    },
    [reset, stop],
  );

  // Runs once by itself, unless the visitor prefers less motion or is already busy with the page.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setTimeout(() => {
      // The cursor would scroll to an app that does not fit in the window.
      const bottom = board.current?.getBoundingClientRect().bottom ?? Infinity;
      if (bottom <= window.innerHeight && !cursor.current) start('script');
    }, 900);
    const cancel = () => window.clearTimeout(timer);
    window.addEventListener('keydown', cancel, { once: true });
    window.addEventListener('pointerdown', cancel, { once: true });

    return () => {
      cancel();
      window.removeEventListener('keydown', cancel);
      window.removeEventListener('pointerdown', cancel);
    };
  }, [start]);

  useEffect(() => () => cursor.current?.destroy(), []);

  // The script types into a field and scrolls to its targets, so it waits while nobody watches and
  // gives way as soon as the visitor uses the page. Events of the cursor itself are not trusted.
  useEffect(() => {
    if (show !== 'script') return;

    if (isInView) cursor.current?.play();
    else cursor.current?.pause();

    const giveWay = (event: Event) => {
      if (event.isTrusted) stop();
    };
    window.addEventListener('keydown', giveWay);
    stage.current?.addEventListener('pointerdown', giveWay);
    const element = stage.current;

    return () => {
      window.removeEventListener('keydown', giveWay);
      element?.removeEventListener('pointerdown', giveWay);
    };
  }, [show, isInView, stop]);

  return (
    <section ref={stage} className="home-field relative overflow-hidden">
      <div className="home-wrap grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-8 pt-10 pb-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pt-20 lg:pb-28">
        <h1 id="hero-title" className="home-headline w-fit lg:self-end">
          Give your page a second{' '}
          <span className="whitespace-nowrap">
            cursor
            <svg
              ref={glyph}
              viewBox="0 0 26 30"
              aria-hidden="true"
              className={`home-glyph ${show ? 'opacity-0' : ''}`}
            >
              <path d="M24.9062 17.8506L14.3359 21.5273L14.2256 21.5664L14.1436 21.6494L6.91113 28.9932L0.762695 1.13574L24.9062 17.8506Z" />
            </svg>
          </span>
        </h1>
        <div className="max-lg:order-last">
          <p className="max-w-[34rem] text-lg leading-relaxed">
            cursor.js moves, clicks and types on your real interface, like a person would. Write the
            steps in one chain and use them for product demos, tours and to show what an AI agent is
            doing.
          </p>
          <div className="mt-8 max-w-md">
            <CopyCommand command="npm install @cursor.js/core" />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              to="/docs/$"
              params={{ _splat: 'installation' }}
              className="home-button inline-flex h-12 items-center px-6"
            >
              Read the docs
            </Link>
            <button
              type="button"
              onClick={() => (show === 'tour' ? stop() : start('tour'))}
              className="home-button-quiet h-12 px-6"
            >
              {show === 'tour' ? 'Stop the tour' : 'Take the tour, with sound'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div ref={board}>
            <TodoApp app={app} />
          </div>
          <div className="home-code">
            <pre className="overflow-x-auto py-4 text-[0.8125rem] leading-7 sm:text-sm sm:leading-7">
              <code>
                <span className="home-line">{'const cursor = new Cursor();'}</span>
                <span className="home-line">{'cursor'}</span>
                {HERO_STEPS.map(({ code }, index) => (
                  <span
                    key={code}
                    className="home-line"
                    data-running={index === step ? '' : undefined}
                  >
                    {code}
                  </span>
                ))}
              </code>
            </pre>
            <button
              type="button"
              disabled={show === 'tour'}
              onClick={() => (show === 'script' ? stop() : start('script'))}
              className="absolute right-3 bottom-3 h-9 cursor-pointer rounded-lg bg-white/12 px-4 text-sm font-semibold hover:bg-white/20 disabled:opacity-40"
            >
              {show === 'script' ? 'Stop' : 'Run'}
            </button>
          </div>
        </div>
      </div>
      <svg
        ref={canvas}
        aria-hidden="true"
        className="home-trace"
        data-running={show ? '' : undefined}
      />
    </section>
  );
}

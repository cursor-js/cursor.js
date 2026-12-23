import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { createCursor } from './create-cursor';
import { EXTRAS, JOBS, type Job } from './jobs';
import { LOOKS, siteLook } from './looks';
import { prefersCalm, resident, useIsCurrent } from './resident';
import { click, hover, perform, say, type Step } from './steps';
import { TodoApp } from './TodoApp';
import type { useTodos } from './use-todos';

const SCENE = 'workshop';
const TITLE = '#example-app-title';

/** What the cursor does right now, as the code panel shows it. */
interface Work {
  needs: Job['needs'];
  steps: Step[];
}

const GREETING: Work = { needs: [], steps: [hover(TITLE), say('What should I do?', 2600)] };

/** The visitor gives the cursor a job and decides how it looks. */
export function Workshop({
  app,
  isTouring,
}: {
  app: ReturnType<typeof useTodos>;
  isTouring: boolean;
}) {
  const [work, setWork] = useState(GREETING);
  const [jobId, setJobId] = useState<string | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [look, setLook] = useState(siteLook);
  const [extras, setExtras] = useState<readonly string[]>([]);

  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLPreElement>(null);
  const hasMet = useRef(false);
  const isCurrent = useIsCurrent(section) && !isTouring;
  const canSee = useInView(stage, 0.6) && isCurrent;

  const usedExtras = EXTRAS.filter(({ id }) => extras.includes(id));

  /** Another cursor takes over in the same place, with the plugins that are chosen now. */
  const start = (next: Work, nextLook = look, parts = usedExtras) => {
    resident.leave();
    const cursor = resident.join(SCENE, (startPoint) =>
      createCursor({
        startPoint,
        look: nextLook,
        plugins: [...parts, ...(next.needs ?? [])].map(({ create }) => create()),
      }),
    );
    if (!cursor) return;
    hasMet.current = true;
    setWork(next);
    perform(cursor, next.steps, setStep).do(() => setStep(null));
  };

  const giveJob = (job: Job) => {
    // Every job needs something to work with.
    const todos = app.todos.length > 0 ? app.todos : app.reset();
    setJobId(job.id);
    start({ needs: job.needs, steps: job.steps(todos) });
  };

  const changeLook = (next: typeof siteLook) => {
    setLook(next);
    setJobId(null);
    start({ needs: [], steps: [hover(TITLE), say('How do I look?', 1800)] }, next);
  };

  const toggleExtra = (id: string) => {
    const next = extras.includes(id) ? extras.filter((other) => other !== id) : [...extras, id];
    setExtras(next);
    setJobId(null);
    start(
      { needs: [], steps: [click('#todo-input'), hover('#todo-add'), click(TITLE)] },
      look,
      EXTRAS.filter((extra) => next.includes(extra.id)),
    );
  };

  // It comes over by itself once and asks for work.
  useEffect(() => {
    if (!canSee || hasMet.current || prefersCalm()) return;
    start(GREETING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSee]);

  const letGo = useCallback(() => {
    resident.leave(SCENE);
    setStep(null);
  }, []);

  // It lets go when the app or the section leaves the window, or it would pull the page back. It does
  // not mind an app that is not there yet: on a phone it scrolls to it first.
  useEffect(() => (canSee ? letGo : undefined), [canSee, letGo]);
  useEffect(() => (isCurrent ? letGo : undefined), [isCurrent, letGo]);

  // Keeps the line that runs in the panel, without moving the page.
  useEffect(() => {
    const line = panel.current?.querySelector<HTMLElement>('[data-running]');
    if (!panel.current || !line) return;
    panel.current.scrollTop = line.offsetTop - panel.current.clientHeight / 2;
  }, [step]);

  const setup = [
    'const cursor = new Cursor();',
    ...look.code,
    ...[...usedExtras, ...(work.needs ?? [])].map(({ code }) => code),
  ];

  return (
    <section ref={section} className="home-band">
      <div className="home-wrap py-14 lg:py-20">
        <h2 className="home-title">Give it a job</h2>
        <p className="mt-4 max-w-[38rem] text-lg text-muted-foreground lg:text-xl">
          This is a real app, not a recording. The cursor finds the elements on the page, and the
          code below is what runs. Plugins do the rest, and{' '}
          <Link
            to="/docs/$"
            params={{ _splat: 'plugins/custom-plugins' }}
            className="text-foreground underline underline-offset-4"
          >
            you can write your own
          </Link>
          : drawing the circles on the board above took under 60 lines.
        </p>
      </div>

      <div className="home-workshop">
        <div className="home-jobs">
          {JOBS.map((job) => (
            <button
              key={job.id}
              type="button"
              aria-pressed={job.id === jobId}
              onClick={() => giveJob(job)}
              className="home-job"
            >
              {job.label}
            </button>
          ))}
        </div>

        <fieldset className="home-looks">
          <legend className="sr-only">Look of the cursor</legend>
          {LOOKS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={option === look}
              aria-label={option.label}
              title={option.label}
              onClick={() => changeLook(option)}
              className="home-look"
            >
              <span
                aria-hidden="true"
                style={option.colors}
                suppressHydrationWarning
                dangerouslySetInnerHTML={{ __html: option.theme.default.html }}
              />
            </button>
          ))}
        </fieldset>

        <fieldset className="home-extras">
          <legend className="sr-only">Effects</legend>
          {EXTRAS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={extras.includes(id)}
              onClick={() => toggleExtra(id)}
              className="home-extra"
            >
              {label}
            </button>
          ))}
        </fieldset>

        <div ref={stage} className="home-stage">
          <TodoApp app={app} />
        </div>

        <pre ref={panel} className="home-code">
          <code>
            {setup.map((line) => (
              <span key={line} className="home-line">
                {line}
              </span>
            ))}
            <span className="home-line">{'\ncursor'}</span>
            {work.steps.map(({ code }, index) => (
              <span
                key={`${index} ${code}`}
                className="home-line"
                data-running={index === step ? '' : undefined}
              >
                {`  ${code}`}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </section>
  );
}

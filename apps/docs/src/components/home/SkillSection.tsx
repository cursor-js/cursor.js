import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { CopyButton, CopyCommand } from './CopyCommand';
import { createCursor } from './create-cursor';
import { prefersCalm, resident, useIsCurrent } from './resident';

const SCENE = 'skill';

const SKILL_FILE = 'https://github.com/cursor-js/skills/blob/main/skills/cursor-js/SKILL.md';

const INSTALL = 'npx skills add cursor-js/skills';

const SHARED_FOLDER = '.agents/skills/cursor-js';

/** What the skills CLI calls each agent, and the folder in the project that it writes to. */
const AGENTS = [
  { name: 'Claude Code', id: 'claude-code', folder: '.claude/skills/cursor-js' },
  { name: 'Cursor', id: 'cursor', folder: SHARED_FOLDER },
  { name: 'Codex', id: 'codex', folder: SHARED_FOLDER },
  { name: 'GitHub Copilot', id: 'github-copilot', folder: SHARED_FOLDER },
  { name: 'Gemini CLI', id: 'gemini-cli', folder: SHARED_FOLDER },
  { name: 'Another one', id: null, folder: SHARED_FOLDER },
];

const PROMPT = 'Use cursor.js to show new users how to add their first task.';

/** How to give a coding agent the skill, so that it can write the sequences. */
export function SkillSection({ isTouring }: { isTouring: boolean }) {
  const [agent, setAgent] = useState(AGENTS[0]);
  const section = useRef<HTMLElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const hasShown = useRef(false);
  const isCurrent = useIsCurrent(section) && !isTouring;
  const canPoint = useInView(intro, 0.9) && isCurrent;

  // The cursor points at the file once, and lets go when the visitor scrolls on.
  useEffect(() => {
    if (!canPoint || hasShown.current || prefersCalm()) return;
    const cursor = resident.join(SCENE, (startPoint) => createCursor({ startPoint }));
    if (!cursor) return;
    hasShown.current = true;
    cursor.hover('#skill-file').say('This file is about me.', { duration: 2600 });
    return () => resident.leave(SCENE);
  }, [canPoint]);

  return (
    <section ref={section} id="agent" className="home-ink home-band scroll-mt-14">
      <div
        ref={intro}
        className="home-wrap grid gap-x-14 gap-y-6 py-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:py-20"
      >
        <h2 className="home-title">Let your agent write it</h2>
        <div>
          <p className="text-lg text-muted-foreground lg:text-xl">
            What a coding agent has to know about cursor.js is in one file: the steps, the plugins,
            and how to wait for things on a page.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              id="skill-file"
              href={SKILL_FILE}
              className="home-button inline-flex h-13 items-center px-7"
            >
              Read SKILL.md
            </a>
            <Link to="/docs/$" params={{ _splat: 'skill' }} className="home-link">
              More about the skill
            </Link>
          </div>
        </div>
      </div>

      <fieldset className="home-agents">
        <legend className="sr-only">Your coding agent</legend>
        {AGENTS.map((option) => (
          <button
            key={option.name}
            type="button"
            aria-pressed={option === agent}
            onClick={() => setAgent(option)}
            className="home-agent"
          >
            {option.name}
          </button>
        ))}
      </fieldset>

      <div className="home-skill">
        <div>
          <h3 className="home-subhead">Add it to your project</h3>
          <div className="mt-5" aria-live="polite">
            <CopyCommand command={agent.id ? `${INSTALL} --agent ${agent.id}` : INSTALL} />
            <p className="mt-4 text-muted-foreground">
              {agent.id
                ? 'This puts SKILL.md in '
                : 'The command looks for the agents you have. Most of them read '}
              <code className="text-foreground">{agent.folder}</code>. You can also save the file
              there yourself.
            </p>
          </div>
        </div>
        <div>
          <h3 className="home-subhead">Then ask for a sequence</h3>
          <div className="home-prompt">
            <p>{PROMPT}</p>
            <CopyButton text={PROMPT} label="Copy the prompt" />
          </div>
          <p className="mt-4 text-muted-foreground">
            Mention cursor.js by name, so that your agent knows when to open the skill.
          </p>
        </div>
      </div>
    </section>
  );
}

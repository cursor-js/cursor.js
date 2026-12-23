import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { createCursor } from './create-cursor';
import { prefersCalm, resident, useIsCurrent } from './resident';

const DISCUSSIONS_URL = 'https://github.com/cursor-js/cursor.js/discussions';

const SCENE = 'feedback';

type Feeling = 'love' | 'hate';

const FEELINGS = [
  { feeling: 'love', label: 'Love it', Icon: ThumbsUp },
  { feeling: 'hate', label: 'Hate it', Icon: ThumbsDown },
] as const;

function newDiscussionUrl(feeling: Feeling, message: string): string {
  const firstLine = message.split('\n')[0].slice(0, 60);
  const params = new URLSearchParams({
    category: 'general',
    title: `${feeling === 'love' ? 'Love it' : 'Hate it'}: ${firstLine}`,
    body: message,
  });
  return `${DISCUSSIONS_URL}/new?${params}`;
}

/** Opens a GitHub Discussion with the message filled in. The tour points at this form by its ids. */
export function FeedbackSection({ isTouring }: { isTouring: boolean }) {
  const [message, setMessage] = useState('');
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [isSent, setIsSent] = useState(false);

  const section = useRef<HTMLElement>(null);
  const choice = useRef<HTMLDivElement>(null);
  const hasVoted = useRef(false);
  const isCurrent = useIsCurrent(section) && !isTouring;
  const canSee = useInView(choice, 1) && isCurrent;

  // The cursor has an opinion, too.
  useEffect(() => {
    if (!canSee || hasVoted.current || prefersCalm()) return;
    const cursor = resident.join(SCENE, (startPoint) => createCursor({ startPoint }));
    if (!cursor) return;
    hasVoted.current = true;
    cursor
      .hover('#feedback-hate')
      .wait(500)
      .hover('#feedback-love')
      .say('I know what I would pick.', { duration: 2600 });
  }, [canSee]);

  useEffect(() => {
    if (!isCurrent) resident.leave(SCENE);
  }, [isCurrent]);

  const text = message.trim();

  const submit = (event: MouseEvent) => {
    if (!text || !feeling) return;
    // A click by a cursor.js cursor is not trusted and must not open GitHub.
    if (event.nativeEvent.isTrusted) {
      window.open(newDiscussionUrl(feeling, text), '_blank', 'noopener,noreferrer');
    }
    setIsSent(true);
  };

  return (
    <section ref={section} id="feedback-section" className="home-field home-band">
      <div className="home-wrap grid gap-10 py-14 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div>
          <h2 id="feedback-title" className="home-title w-fit">
            Love it or hate it?
          </h2>
          <p className="mt-4 max-w-[30rem] text-lg">
            Tell us on GitHub Discussions, or{' '}
            <a href={DISCUSSIONS_URL} className="underline underline-offset-4">
              read what others said
            </a>
            .
          </p>
        </div>

        <div>
          {isSent ? (
            <p className="py-10 text-lg">
              <strong className="block">Thank you.</strong> Finish posting it in the GitHub tab.
            </p>
          ) : (
            <>
              <div ref={choice} id="feedback-choice" className="home-choice">
                {FEELINGS.map(({ feeling: value, label, Icon }) => (
                  <button
                    key={value}
                    id={`feedback-${value}`}
                    type="button"
                    aria-pressed={feeling === value}
                    onClick={() => setFeeling(value)}
                    className="home-vote"
                  >
                    <Icon className="size-6" />
                    {label}
                  </button>
                ))}
              </div>
              <label htmlFor="feedback-message" className="mt-5 block font-semibold">
                What should we know?
              </label>
              <textarea
                id="feedback-message"
                rows={4}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className="home-input mt-2 w-full resize-none p-3"
              />
              <button
                id="feedback-submit"
                type="button"
                disabled={!text || !feeling}
                onClick={submit}
                className="home-button mt-4 h-12 w-full px-6"
              >
                Post on GitHub
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

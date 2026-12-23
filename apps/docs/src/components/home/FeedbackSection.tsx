import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

const DISCUSSIONS_URL = 'https://github.com/cursor-js/cursor.js/discussions';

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
export function FeedbackSection() {
  const [message, setMessage] = useState('');
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [isSent, setIsSent] = useState(false);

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
    <section id="feedback-section" className="home-field">
      <div className="home-wrap grid gap-10 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28">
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

        <div className="home-window">
          {isSent ? (
            <p className="py-10 text-lg">
              <strong className="block">Thank you.</strong> Finish posting it in the GitHub tab.
            </p>
          ) : (
            <>
              <div id="feedback-choice" className="grid grid-cols-2 gap-3">
                {FEELINGS.map(({ feeling: value, label, Icon }) => (
                  <button
                    key={value}
                    id={`feedback-${value}`}
                    type="button"
                    aria-pressed={feeling === value}
                    onClick={() => setFeeling(value)}
                    className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border font-semibold hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    <Icon className="size-4" />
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
                className="mt-2 w-full resize-none rounded-lg border bg-background p-3 outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20"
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

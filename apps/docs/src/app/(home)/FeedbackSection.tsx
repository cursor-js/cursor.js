'use client';

import { useState, type MouseEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ExternalLink, ThumbsUp, ThumbsDown } from 'lucide-react';

const DISCUSSIONS_URL = 'https://github.com/cursor-js/cursor.js/discussions';

function newDiscussionUrl(type: 'love' | 'hate', message: string): string {
  const firstLine = message.trim().split('\n')[0].slice(0, 60);
  const params = new URLSearchParams({
    category: 'general',
    title: `${type === 'love' ? 'Love it' : 'Hate it'}: ${firstLine}`,
    body: message.trim(),
  });
  return `${DISCUSSIONS_URL}/new?${params.toString()}`;
}

/**
 * "Love it or Hate it?" without a database: a real submit opens a new GitHub Discussion with the
 * message filled in. The home tour also drives this form; its clicks are not trusted user events,
 * so they only show the thank-you state and never open GitHub.
 */
export function FeedbackSection() {
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'love' | 'hate' | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: MouseEvent<HTMLButtonElement>) => {
    if (!message.trim() || !type) return;

    if (event.nativeEvent.isTrusted) {
      window.open(newDiscussionUrl(type, message), '_blank', 'noopener,noreferrer');
    }

    setMessage('');
    setType(null);
    setSubmitted(true);
  };

  return (
    <div id="feedback-section" className="w-full max-w-4xl mx-auto py-24 px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Love it or Hate it?
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Tell us what you think about cursor.js on GitHub Discussions.
        </p>
      </div>

      {!submitted ? (
        <div className="bg-card text-card-foreground rounded-xl border shadow-sm p-6 mb-8">
          <div className="flex gap-4 mb-6">
            <Button
              id="feedback-love"
              variant={type === 'love' ? 'default' : 'outline'}
              className={`flex-1 ${type === 'love' ? 'bg-green-600 hover:bg-green-700' : 'border-green-200 hover:bg-green-50 hover:text-green-600 dark:border-green-900/50 dark:hover:bg-green-900/20'}`}
              onClick={() => setType('love')}
            >
              <ThumbsUp className="mr-2 h-4 w-4" />
              Love it
            </Button>
            <Button
              id="feedback-hate"
              variant={type === 'hate' ? 'default' : 'outline'}
              className={`flex-1 ${type === 'hate' ? 'bg-red-600 hover:bg-red-700' : 'border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-red-900/50 dark:hover:bg-red-900/20'}`}
              onClick={() => setType('hate')}
            >
              <ThumbsDown className="mr-2 h-4 w-4" />
              Hate it
            </Button>
          </div>
          <Textarea
            id="feedback-message"
            placeholder="Share your thoughts..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="min-h-[120px] mb-6 resize-none"
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Opens a new discussion on GitHub with your message filled in.
            </p>
            <Button
              id="feedback-submit"
              className="w-full sm:w-auto"
              onClick={handleSubmit}
              disabled={!message.trim() || !type}
            >
              Post on GitHub
              <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="bg-card text-card-foreground rounded-xl border shadow-sm p-8 mb-8 text-center">
          <h3 className="text-xl font-semibold mb-2">Thank you for your feedback!</h3>
          <p className="text-muted-foreground">
            Finish posting it in the GitHub tab, or read what others said below.
          </p>
        </div>
      )}

      <div className="text-center">
        <a
          href={DISCUSSIONS_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground underline"
        >
          Read the discussions on GitHub
          <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

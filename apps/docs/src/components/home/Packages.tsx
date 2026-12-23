import { Link } from '@tanstack/react-router';

const PACKAGES = [
  {
    name: '@cursor.js/core',
    docs: 'core-api/cursor',
    does: 'The cursor, its steps and the basic plugins. No dependencies, and it works with any framework.',
  },
  {
    name: '@cursor.js/plugins',
    docs: 'plugins/spotlight',
    does: 'Spotlight, outline, trail, particles, floating bubbles, wait for user, and more cursor themes.',
  },
  {
    name: '@cursor.js/remotion',
    docs: 'remotion',
    does: 'The cursor for videos that you render with Remotion.',
  },
  {
    name: '@cursor.js/tts',
    docs: 'plugins/tts',
    does: 'Turns your lines into speech on your own server, with Gemini, OpenAI or Vercel AI Gateway.',
  },
  {
    name: 'React player',
    docs: 'ui/react',
    does: 'Play, pause and restart buttons for a sequence, installed as source with shadcn.',
  },
  {
    name: 'Agent skill',
    docs: 'skill',
    does: 'Teaches your coding agent to write cursor.js sequences.',
  },
];

export function Packages() {
  return (
    <section className="border-t">
      <div className="home-wrap grid gap-10 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16 lg:py-28">
        <div>
          <h2 className="home-title">Free, all of it</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Every package is open source under the MIT license. There is no paid version and you do
            not need an account.
          </p>
          <a
            href="https://github.com/cursor-js/cursor.js"
            className="home-button mt-7 inline-flex h-12 items-center px-6"
          >
            See the source on GitHub
          </a>
        </div>
        <dl>
          {PACKAGES.map(({ name, docs, does }) => (
            <div
              key={name}
              className="grid gap-x-6 gap-y-1 border-b py-4 first:pt-0 sm:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <dt className="font-semibold">
                <Link
                  to="/docs/$"
                  params={{ _splat: docs }}
                  className="underline decoration-border underline-offset-4 hover:decoration-current"
                >
                  {name}
                </Link>
              </dt>
              <dd className="text-muted-foreground">{does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

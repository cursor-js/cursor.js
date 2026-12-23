import { Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { useInView } from '@/hooks/use-in-view';

const CODE = `const script = cursorScript()
  .click('#invite')
  .type('#email', 'grace@example.com')
  .click('#role-editor')
  .click('#send');

<CursorStage script={script}>
  <Members />
</CursorStage>`;

export function RemotionSection() {
  const video = useRef<HTMLVideoElement>(null);
  const isInView = useInView(video, 0.5);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The browser may refuse to play, for example to save power. The controls still work.
    if (isInView) video.current?.play().catch(() => {});
    else video.current?.pause();
  }, [isInView]);

  return (
    <section className="home-ink">
      <div className="home-wrap grid grid-cols-[minmax(0,1fr)] items-center gap-x-14 gap-y-10 py-20 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:py-28">
        <video
          ref={video}
          src="/remotion/invite.mp4"
          poster="/remotion/invite.jpg"
          width={1280}
          height={720}
          muted
          loop
          playsInline
          controls
          preload="none"
          aria-label="A cursor invites a person: it opens a dialog, types an email address, picks a role and sends the invitation."
          className="w-full rounded-xl"
        />
        <div className="min-w-0">
          <h2 className="home-title">Or render it as a video</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            The same cursor works in Remotion. It finds the buttons in your React components, so you
            never measure positions or set keyframes, and every render comes out the same.
          </p>
          <pre className="mt-6 overflow-x-auto text-[0.8125rem] leading-6">
            <code>{CODE}</code>
          </pre>
          <Link
            to="/docs/$"
            params={{ _splat: 'remotion' }}
            className="home-button mt-7 inline-flex h-12 items-center px-6"
          >
            Set up Remotion
          </Link>
        </div>
      </div>
    </section>
  );
}

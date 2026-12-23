import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import invite from './invite-steps.json';

/** The video follows the scrolling where it fits on the screen and motion is welcome. */
const CAN_PIN = '(min-height: 34rem) and (prefers-reduced-motion: no-preference)';

/** How much of the way to the wanted time the video goes in one frame. */
const EASE = 0.22;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const stepAt = (ms: number) => {
  const index = invite.steps.findIndex(({ to }) => ms < to);
  return index === -1 ? invite.steps.length - 1 : index;
};

/** A video made with @cursor.js/remotion. Scrolling moves it, and its code is the subtitle. */
export function VideoSection() {
  const [step, setStep] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const timeline = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!track.current || !video.current || !timeline.current) return;
    const film = video.current;
    const bars = [...timeline.current.children] as HTMLElement[];

    const show = (ms: number) => {
      setStep(stepAt(ms));
      invite.steps.forEach(({ from, to }, index) => {
        bars[index].style.setProperty('--done', String(clamp((ms - from) / (to - from))));
      });
    };

    if (window.matchMedia(CAN_PIN).matches) return followScroll(track.current, film, show);

    film.controls = true;
    const follow = () => show(film.currentTime * 1000);
    film.addEventListener('timeupdate', follow);
    return () => film.removeEventListener('timeupdate', follow);
  }, []);

  return (
    <section className="home-ink home-band">
      <div className="home-wrap grid gap-x-14 gap-y-6 pt-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:pt-20">
        <h2 className="home-title">Or put it in a video</h2>
        <div>
          <p className="text-lg text-muted-foreground lg:text-xl">
            The same steps work in Remotion. The cursor finds the buttons in your React components,
            so you never measure positions or set keyframes.
          </p>
          <Link
            to="/docs/$"
            params={{ _splat: 'remotion' }}
            className="home-link mt-4 inline-block"
          >
            Set up Remotion
          </Link>
        </div>
      </div>

      <div ref={track} className="home-track">
        <div className="home-pin home-wrap">
          <video
            ref={video}
            src="/remotion/invite-scrub.mp4"
            poster="/remotion/invite.jpg"
            width={1280}
            height={720}
            muted
            playsInline
            preload="none"
            aria-label="A cursor invites a person: it opens a dialog, types an email address, picks a role and sends the invitation."
            className="home-video"
          />
          <code className="home-subtitle">{invite.steps[step].code}</code>
          <div ref={timeline} aria-hidden="true" className="home-timeline">
            {invite.steps.map(({ from, to }) => (
              <span key={from} style={{ flexGrow: to - from }} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Ties the time of the video to how far the visitor has scrolled through its track. */
function followScroll(track: HTMLElement, video: HTMLVideoElement, show: (ms: number) => void) {
  let shown = 0;
  let request = 0;

  const frame = () => {
    const box = track.getBoundingClientRect();
    const way = box.height - window.innerHeight;
    const wanted = clamp(-box.top / way);
    shown = Math.abs(wanted - shown) < 0.0005 ? wanted : shown + (wanted - shown) * EASE;
    const ms = shown * invite.durationMs;
    show(ms);
    // A new seek while one is running would make the browser drop frames.
    if (video.readyState > 0 && !video.seeking) {
      video.currentTime = Math.min(ms / 1000, video.duration - 0.05);
    }
    request = requestAnimationFrame(frame);
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      cancelAnimationFrame(request);
      if (!entry.isIntersecting) return;
      if (video.preload !== 'auto') {
        video.preload = 'auto';
        // Safari shows no frames of a video that has never played.
        video.play().then(
          () => video.pause(),
          () => {},
        );
      }
      request = requestAnimationFrame(frame);
    },
    { rootMargin: '60% 0px' },
  );
  observer.observe(track);

  return () => {
    observer.disconnect();
    cancelAnimationFrame(request);
  };
}

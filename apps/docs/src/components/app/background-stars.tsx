import { useMemo } from 'react';
import { useTheme } from 'next-themes';
import { useHydrated } from '@/hooks/use-hydrated';
import { seededRandom } from '@/lib/seeded-random';
import './background-stars.css';

export function BackgroundStars({ count = 80 }) {
  const { resolvedTheme } = useTheme();
  const hydrated = useHydrated();

  const stars = useMemo(() => {
    const random = seededRandom(count);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: random() * 100,
      y: random() * 100,
      size: 1 + random() * 2,
      dur: 2 + random() * 4,
      delay: random() * 5,
    }));
  }, [count]);

  // The theme is only known in the browser, so stars appear after hydration in dark mode.
  if (!hydrated || resolvedTheme !== 'dark') return null;

  return (
    <>
      {stars.map((s) => (
        <div
          key={s.id}
          className="bg-star"
          style={
            {
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: `${s.size}px`,
              height: `${s.size}px`,
              '--dur': `${s.dur}s`,
              '--delay': `${s.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </>
  );
}

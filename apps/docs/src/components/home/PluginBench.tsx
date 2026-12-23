import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';
import { PLUGIN_BENCH } from '@/lib/demos';

/** Pick a plugin, watch it work and see the code for it. */
export function PluginBench() {
  const [selected, setSelected] = useState(PLUGIN_BENCH[0]);
  const frame = useRef<HTMLDivElement>(null);
  // The demos type into fields, which would pull the page to them while they are out of view.
  const isInView = useInView(frame, 0.4);

  return (
    <section className="home-wrap py-20 lg:py-28">
      <h2 className="home-title">Add what the scene needs</h2>
      <p className="mt-4 max-w-[36rem] text-lg text-muted-foreground">
        The core only moves, clicks and types. Everything else is a plugin, and{' '}
        <Link
          to="/docs/$"
          params={{ _splat: 'plugins/custom-plugins' }}
          className="text-foreground underline underline-offset-4"
        >
          you can write your own
        </Link>
        .
      </p>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12">
        <ul className="flex gap-1 overflow-x-auto pb-2 lg:block lg:pb-0">
          {PLUGIN_BENCH.map((plugin) => (
            <li key={plugin.demo} className="shrink-0">
              <button
                type="button"
                aria-pressed={plugin === selected}
                onClick={() => setSelected(plugin)}
                className="w-full cursor-pointer rounded-lg px-3 py-2 text-left hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <span className="font-semibold">{plugin.name}</span>
                <span className="hidden text-sm opacity-75 lg:block">{plugin.does}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="min-w-0">
          <div ref={frame} className="h-[26rem] overflow-hidden rounded-xl border bg-background">
            {isInView && (
              <iframe
                key={selected.demo}
                src={`/demos/${selected.demo}`}
                title={`Demo of the ${selected.name} plugin`}
                className="size-full"
              />
            )}
          </div>
          <div className="home-code mt-4">
            <pre className="overflow-x-auto px-5 py-4 text-sm leading-7">
              <code>{selected.code}</code>
            </pre>
          </div>
          <Link
            to="/docs/$"
            params={{ _splat: selected.docs }}
            className="mt-4 inline-block font-semibold text-primary underline underline-offset-4"
          >
            All options of {selected.name}
          </Link>
        </div>
      </div>
    </section>
  );
}

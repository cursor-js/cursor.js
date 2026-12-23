import { DynamicCodeBlock } from 'fumadocs-ui/components/dynamic-codeblock';
import player from '../../../registry/default/cursor-player/cursor-player.tsx?raw';
import usePlayer from '../../../registry/default/cursor-player/use-cursor-player.ts?raw';

const FILES = [
  { target: '@components/cursor-player.tsx', lang: 'tsx', code: player },
  { target: '@hooks/use-cursor-player.ts', lang: 'ts', code: usePlayer },
];

export function CursorPlayerSourceFiles() {
  return (
    <div className="mt-4 space-y-6">
      {FILES.map(({ target, lang, code }) => (
        <div key={target} className="overflow-hidden rounded-2xl border border-border/70">
          <div className="border-b border-border/70 bg-muted/30 px-4 py-2 text-sm font-medium text-foreground">
            {target}
          </div>
          <DynamicCodeBlock
            lang={lang}
            code={code}
            codeblock={{
              allowCopy: true,
              className: 'my-0 rounded-none border-0 bg-transparent shadow-none',
              viewportProps: { className: 'max-h-none bg-transparent px-2 py-4' },
            }}
          />
        </div>
      ))}
    </div>
  );
}

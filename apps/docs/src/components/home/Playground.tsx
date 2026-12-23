import { useTheme } from 'next-themes';
import { lazy, Suspense, useRef, useState } from 'react';
import { useInView } from '@/hooks/use-in-view';

const CodeEditor = lazy(() => import('@uiw/react-textarea-code-editor'));

const FIRST_FILES = {
  html: `<label>Your name <input id="name"></label>
<button id="greet" onclick="hello.textContent = 'Hello ' + document.querySelector('#name').value">
  Say hello
</button>
<p id="hello"></p>`,
  js: `import { Cursor, ThemePlugin } from 'https://esm.sh/@cursor.js/core';

const cursor = new Cursor();
cursor.use(new ThemePlugin());

cursor
  .type('#name', 'Ada')
  .click('#greet')
  .hover('#hello');`,
};

const TABS = [
  { file: 'js', label: 'script.js' },
  { file: 'html', label: 'index.html' },
] as const;

const toDocument = ({ html, js }: typeof FIRST_FILES) => `<!DOCTYPE html>
<style>
  body { font: 16px/1.6 system-ui, sans-serif; padding: 24px; color: #0f2a21; background: white; }
  input, button { font: inherit; padding: 6px 12px; }
</style>
${html}
<script>
  // Without this, typing in the preview would scroll the whole page to it.
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options) {
    focus.call(this, { ...options, preventScroll: true });
  };
</script>
<script type="module">${js}</script>`;

/** Runs edited code in a sandboxed frame, with the published package from esm.sh. */
export function Playground() {
  const [files, setFiles] = useState(FIRST_FILES);
  const [file, setFile] = useState<keyof typeof FIRST_FILES>('js');
  const [run, setRun] = useState<{ id: number; page: string } | null>(null);
  const { resolvedTheme } = useTheme();
  const section = useRef<HTMLElement>(null);
  const isInView = useInView(section);
  const [hasEditor, setHasEditor] = useState(false);
  // The editor is large, so it only loads for people who get this far.
  if (isInView && !hasEditor) setHasEditor(true);

  return (
    <section ref={section} className="home-wrap py-20 lg:py-28">
      <h2 className="home-title">Try it here</h2>
      <p className="mt-4 max-w-[36rem] text-lg text-muted-foreground">
        Change the script and run it. There is no build step: the page loads the package from
        esm.sh.
      </p>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border lg:h-[26rem] lg:grid-cols-2">
        <div className="flex min-h-80 min-w-0 flex-col border-b lg:border-r lg:border-b-0">
          <div className="flex items-center gap-1 border-b bg-muted p-2">
            {TABS.map((tab) => (
              <button
                key={tab.file}
                type="button"
                aria-pressed={file === tab.file}
                onClick={() => setFile(tab.file)}
                className="cursor-pointer rounded-md px-3 py-1.5 font-mono text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground"
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setRun({ id: (run?.id ?? 0) + 1, page: toDocument(files) })}
              className="home-button ml-auto h-9 px-5 text-sm"
            >
              Run
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            {hasEditor && (
              <Suspense>
                <CodeEditor
                  value={files[file]}
                  language={file}
                  aria-label={file === 'js' ? 'script.js' : 'index.html'}
                  onChange={(event) => setFiles({ ...files, [file]: event.target.value })}
                  padding={16}
                  data-color-mode={resolvedTheme === 'dark' ? 'dark' : 'light'}
                  style={{
                    minHeight: '100%',
                    backgroundColor: 'transparent',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: 14,
                    lineHeight: 1.7,
                  }}
                />
              </Suspense>
            )}
          </div>
        </div>

        <div className="min-h-72 bg-white">
          {run ? (
            <iframe
              key={run.id}
              srcDoc={run.page}
              title="The page that your script runs on"
              sandbox="allow-scripts"
              className="size-full min-h-72"
            />
          ) : (
            <p className="grid h-full place-items-center p-8 text-center text-[#0F2A21]/70">
              Press Run to see the script at work.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

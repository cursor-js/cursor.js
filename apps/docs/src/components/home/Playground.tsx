import { useTheme } from 'next-themes';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import { useInView } from '@/hooks/use-in-view';
import { createCursor } from './create-cursor';
import { prefersCalm, resident, useIsCurrent } from './resident';

const CodeEditor = lazy(() => import('@uiw/react-textarea-code-editor'));

const SCENE = 'playground';

const SETUP = `import { Cursor, ThemePlugin } from 'https://esm.sh/@cursor.js/core';

const cursor = new Cursor();
cursor.use(new ThemePlugin());
`;

/** The cursor types this part itself. */
const CHAIN = `
cursor
  .type('#name', 'Ada')
  .click('#greet')
  .hover('#hello');`;

const FIRST_FILES = {
  html: `<label>Your name <input id="name"></label>
<button id="greet" onclick="hello.textContent = 'Hello ' + document.querySelector('#name').value">
  Say hello
</button>
<p id="hello"></p>`,
  js: SETUP,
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
export function Playground({ isTouring }: { isTouring: boolean }) {
  const [files, setFiles] = useState(FIRST_FILES);
  const [file, setFile] = useState<keyof typeof FIRST_FILES>('js');
  const [run, setRun] = useState<{ id: number; page: string } | null>(null);
  const { resolvedTheme } = useTheme();
  const section = useRef<HTMLElement>(null);
  const isInView = useInView(section);
  const editor = useRef<HTMLDivElement>(null);
  const isCurrent = useIsCurrent(section) && !isTouring;
  const canWrite = useInView(editor, 0.95) && isCurrent;
  const [hasEditor, setHasEditor] = useState(false);
  const [script, setScript] = useState<'missing' | 'writing' | 'written'>('missing');
  // The editor is large, so it only loads for people who get this far.
  if (isInView && !hasEditor) setHasEditor(true);

  const writeAtOnce = useCallback(() => {
    resident.leave(SCENE);
    setFiles((before) => ({ ...before, js: SETUP + CHAIN }));
    setScript('written');
  }, []);

  // The cursor writes the script and runs it, unless the visitor is already busy with the keyboard.
  useEffect(() => {
    if (!canWrite || script !== 'missing') return;
    const isBusy = document.activeElement !== document.body;
    const timer = window.setTimeout(() => {
      const cursor =
        prefersCalm() || isBusy
          ? null
          : resident.join(SCENE, (startPoint) => createCursor({ startPoint }));
      if (!cursor) {
        writeAtOnce();
        return;
      }
      setFile('js');
      setScript('writing');
      cursor
        .waitFor('#playground-code')
        .hover('#playground-code')
        .say('I will write this one.', { duration: 1500 })
        .type('#playground-code', CHAIN, { delay: 38 })
        .click('#playground-run')
        .do(() => setScript('written'));
    }, 200);
    return () => window.clearTimeout(timer);
    // Its own state must not stop it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWrite]);

  // It stops when the visitor scrolls on, and starts again the next time.
  useEffect(() => {
    if (canWrite) return;
    resident.leave(SCENE);
    if (script !== 'writing') return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFiles((before) => ({ ...before, js: SETUP }));
    setScript('missing');
  }, [canWrite, script]);

  // Whoever wants to write or run it now gets the finished script.
  const takeOver = (event: SyntheticEvent) => {
    if (event.nativeEvent.isTrusted && script !== 'written') writeAtOnce();
  };

  return (
    <section ref={section} className="home-band">
      <div className="home-wrap py-14 lg:py-20">
        <h2 className="home-title">Now you</h2>
        <p className="mt-4 max-w-[36rem] text-lg text-muted-foreground lg:text-xl">
          Change the script and run it. There is no build step: the page loads the package from
          esm.sh.
        </p>
      </div>

      <div className="home-playground" onPointerDown={takeOver} onKeyDown={takeOver}>
        <div ref={editor} className="flex min-h-80 min-w-0 flex-col">
          <div className="home-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.file}
                type="button"
                aria-pressed={file === tab.file}
                onClick={() => setFile(tab.file)}
                className="home-tab"
              >
                {tab.label}
              </button>
            ))}
            <button
              id="playground-run"
              type="button"
              onClick={() => setRun({ id: (run?.id ?? 0) + 1, page: toDocument(files) })}
              className="home-run"
            >
              Run
            </button>
          </div>
          <div className="flex-1 overflow-auto">
            {hasEditor && (
              <Suspense>
                <CodeEditor
                  id="playground-code"
                  value={files[file]}
                  language={file}
                  aria-label={file === 'js' ? 'script.js' : 'index.html'}
                  onChange={(event) => setFiles({ ...files, [file]: event.target.value })}
                  // The editor indents new lines for a person. The cursor does that itself.
                  onKeyDown={(event) => event.nativeEvent.isTrusted}
                  padding={24}
                  data-color-mode={resolvedTheme === 'dark' ? 'dark' : 'light'}
                  style={{
                    minHeight: '100%',
                    backgroundColor: 'transparent',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: 15,
                    lineHeight: 1.7,
                  }}
                />
              </Suspense>
            )}
          </div>
        </div>

        <div className="home-preview">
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

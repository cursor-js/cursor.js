// @vitest-environment node
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

/** Bundles a small app the way a user's build does and returns the code. */
async function bundle(code: string): Promise<string> {
  const result = (await build({
    configFile: false,
    logLevel: 'silent',
    root: import.meta.dirname,
    plugins: [
      {
        name: 'app',
        resolveId: (id) => (id === 'virtual:app' ? `${import.meta.dirname}/app.ts` : undefined),
        load: (id) => (id.endsWith('/app.ts') ? code : undefined),
      },
    ],
    build: { write: false, rolldownOptions: { input: 'virtual:app' } },
  })) as Rolldown.RolldownOutput;
  return result.output[0].code;
}

describe('the package in a bundle', () => {
  it('leaves out plugins that are not used', async () => {
    const code = await bundle(`import { Cursor } from './index.js'; new Cursor();`);

    expect(code).not.toContain('<svg');
    expect(code).not.toContain('SpeechPlugin');
  });

  it('keeps plugins that are used', async () => {
    const code = await bundle(
      `import { Cursor, ThemePlugin } from './index.js'; new Cursor().use(new ThemePlugin());`,
    );

    expect(code.match(/<svg/g)).toHaveLength(3);
  });
});

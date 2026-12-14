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

describe('cursor themes in a bundle', () => {
  it('contains only the cursors that are used', async () => {
    const code = await bundle(
      `import { macosCursor } from './cursors.js'; console.log(macosCursor().html);`,
    );

    expect(code.match(/<svg/g)).toHaveLength(1);
    expect(code).toContain('macosCursor');
    expect(code).not.toContain('figmaSmooth');
  });

  it('contains every cursor when the catalog is used', async () => {
    const code = await bundle(
      `import { cursorCatalog } from './cursors.js'; console.log(cursorCatalog);`,
    );

    expect(code.match(/<svg/g)).toHaveLength(17);
  });
});

// @vitest-environment node
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';
import manifest from '../package.json' with { type: 'json' };

/** Builds the package with its own config, without writing files. */
async function buildWith(configFile: string): Promise<string> {
  const outputs = (await build({
    configFile: `${import.meta.dirname}/../${configFile}`,
    root: `${import.meta.dirname}/..`,
    logLevel: 'silent',
    build: { write: false, emptyOutDir: false },
  })) as Rolldown.RolldownOutput[];
  return [outputs]
    .flat()
    .flatMap(({ output }) => output)
    .map((file) => ('code' in file ? file.code : ''))
    .join('\n');
}

describe('Floating UI', () => {
  it('is installed with the package instead of being copied into it', async () => {
    const code = await buildWith('vite.config.ts');

    expect(code).toMatch(/from\s*["']@floating-ui\/dom["']/);
    expect(code).toMatch(/require\(["'`]@floating-ui\/dom["'`]\)/);
    expect(manifest.dependencies).toHaveProperty('@floating-ui/dom');
    expect(manifest.peerDependencies).not.toHaveProperty('@floating-ui/dom');
  });

  it('is part of the file for script tags, which cannot import it', async () => {
    const code = await buildWith('vite.config.browser.ts');

    expect(code).not.toMatch(/require\(["'`]@floating-ui\/dom["'`]\)/);
  });
});

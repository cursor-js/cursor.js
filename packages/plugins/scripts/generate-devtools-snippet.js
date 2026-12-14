import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(scriptDir, '..');
const distDir = resolve(packageRoot, 'dist');
const pluginsBundlePath = resolve(distDir, 'cursorjs-plugins.global.js');
const outputPath = resolve(distDir, 'cursorjs-devtools-snippet.js');

function indentBlock(value, spaces) {
  const indent = ' '.repeat(spaces);
  return value
    .split('\n')
    .map((line) => `${indent}${line}`)
    .join('\n');
}

const pluginsBundle = await readFile(pluginsBundlePath, 'utf8');

const snippet = `(() => {
  const DEFAULT_CORE_URL = 'https://unpkg.com/@cursor.js/core@latest/dist/cursor.umd.cjs';

  function getTrustedScriptUrl(url) {
    if (!window.trustedTypes || typeof window.trustedTypes.createPolicy !== 'function') {
      return url;
    }

    try {
      const policy = window.trustedTypes.createPolicy('cursor-devtools-policy', {
        createScriptURL: (value) => value,
      });

      return policy.createScriptURL(url);
    } catch (error) {
      console.warn('[cursor.js] Trusted Types policy could not be created, falling back to the raw URL.', error);
      return url;
    }
  }

  async function loadScript(url) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');

      script.src = getTrustedScriptUrl(url);
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load script: ' + url));

      document.head.appendChild(script);
    });
  }

  async function ensureCore(coreUrl = DEFAULT_CORE_URL) {
    if (window.Cursor) {
      return window.Cursor;
    }

    await loadScript(coreUrl);

    if (!window.Cursor) {
      throw new Error('Cursor core loaded, but window.Cursor is still unavailable.');
    }

    return window.Cursor;
  }

  function ensurePluginsLoaded() {
    if (window.CursorJsPlugins) {
      return window.CursorJsPlugins;
    }

${indentBlock(pluginsBundle, 4)}

    if (!window.CursorJsPlugins) {
      throw new Error('cursor.js plugins loaded, but window.CursorJsPlugins is still unavailable.');
    }

    return window.CursorJsPlugins;
  }

  function installDefaultPlugins(cursor, coreApi, pluginsApi, options = {}) {
    const defaultPlugins = [];

    if (options.useDefaultPlugins !== false) {
      defaultPlugins.push(new coreApi.SayPlugin(options.sayPluginOptions));
      defaultPlugins.push(new coreApi.SpeechPlugin(options.speechPluginOptions));
      defaultPlugins.push(new pluginsApi.TrailPlugin(options.trailPluginOptions));
      defaultPlugins.push(new pluginsApi.ParticlePlugin(options.particlePluginOptions));
      defaultPlugins.push(new pluginsApi.OutlinePlugin(options.outlinePluginOptions));
      defaultPlugins.push(new pluginsApi.SpotlightPlugin(options.spotlightPluginOptions));
      defaultPlugins.push(new pluginsApi.FloatingPlugin(options.floatingPluginOptions));
      defaultPlugins.push(new pluginsApi.WaitForUserPlugin(options.waitForUserPluginOptions));
    }

    const extraPlugins = Array.isArray(options.plugins) ? options.plugins : [];

    for (const plugin of [...defaultPlugins, ...extraPlugins]) {
      if (plugin) {
        cursor.use(plugin);
      }
    }
  }

  function createCursorHandle(cursor) {
    return new Proxy(cursor, {
      get(target, property, receiver) {
        if (property === 'then') {
          return undefined;
        }

        const value = Reflect.get(target, property, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  }

  async function createCursorDemo(options = {}) {
    const coreApi = await ensureCore(options.coreUrl);
    const pluginsApi = ensurePluginsLoaded();
    const cursor = new coreApi.Cursor(options.cursorOptions);

    installDefaultPlugins(cursor, coreApi, pluginsApi, options);

    return createCursorHandle(cursor);
  }

  async function runCursorDemo(demo, options = {}) {
    const cursor = await createCursorDemo(options);

    if (typeof demo === 'function') {
      await demo(cursor, {
        core: window.Cursor,
        plugins: window.CursorJsPlugins,
      });
    }

    return cursor;
  }

  window.createCursorDemo = createCursorDemo;
  window.runCursorDemo = runCursorDemo;

  console.log([
    '[cursor.js] DevTools demo helpers are ready.',
    '[cursor.js] Default setup installs SayPlugin, SpeechPlugin, and the @cursor.js/plugins set.',
    'Create a cursor: const cursor = await createCursorDemo();',
    'Run a page-specific demo: await runCursorDemo(async (cursor) => {',
    '  await cursor.say("Hello!").wait(500).move("h1").finished;',
    '});',
  ].join('\\n'));
})();`;

await mkdir(distDir, { recursive: true });
await writeFile(outputPath, snippet, 'utf8');

console.log(`Created ${outputPath}`);

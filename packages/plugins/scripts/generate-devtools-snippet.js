import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(scriptDir, '..');
const distDir = resolve(packageRoot, 'dist');
const proBundlePath = resolve(distDir, 'cursorjs-pro.global.js');
const outputPath = resolve(distDir, 'cursorjs-devtools-snippet.js');
const docsEnvPath = resolve(packageRoot, '..', '..', 'apps', 'docs', '.env');
const internalDemoKeyNames = [
  'NEXT_PUBLIC_CURSORJS_INTERNAL_DEMO_LICENSE_KEY',
  'INTERNAL_GEMINI_TTS_LICENSE_KEY',
];

function indentBlock(value, spaces) {
  const indent = ' '.repeat(spaces);
  return value
    .split('\n')
    .map((line) => `${indent}${line}`)
    .join('\n');
}

function escapeForTemplateLiteral(value) {
  return value.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${');
}

function readEnvValue(source, key) {
  const pattern = new RegExp(`^${key}=([^\\r\\n]*)$`, 'm');
  const match = source.match(pattern);
  return match?.[1]?.trim() ?? '';
}

const proBundle = await readFile(proBundlePath, 'utf8');
const docsEnv = await readFile(docsEnvPath, 'utf8');
const embeddedInternalDemoLicenseKey =
  internalDemoKeyNames.map((key) => readEnvValue(docsEnv, key)).find(Boolean) ?? '';

const snippet = `(() => {
  const DEFAULT_CORE_URL = 'https://unpkg.com/@cursor.js/core@latest/dist/cursor.umd.cjs';
  const INTERNAL_GEMINI_TTS_LICENSE_KEY =
    window.__CURSOR_INTERNAL_GEMINI_TTS_LICENSE_KEY__ ?? '${escapeForTemplateLiteral(embeddedInternalDemoLicenseKey)}';
  const DEFAULT_GEMINI_TTS_OPTIONS = {
    speaker: 'Aoede',
    style: 'conversational',
    model: 'gemini-3.1-flash-tts-preview',
    language: 'en-US',
    licenseKey: INTERNAL_GEMINI_TTS_LICENSE_KEY,
  };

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

  function ensureProLoaded() {
    if (window.CursorJsPro) {
      return window.CursorJsPro;
    }

${indentBlock(proBundle, 4)}

    if (!window.CursorJsPro) {
      throw new Error('Cursor Pro loaded, but window.CursorJsPro is still unavailable.');
    }

    return window.CursorJsPro;
  }

  function installDefaultPlugins(cursor, coreApi, proApi, options = {}) {
    const defaultPlugins = [];

    if (options.useDefaultPlugins !== false) {
      defaultPlugins.push(new coreApi.SayPlugin(options.sayPluginOptions));
      defaultPlugins.push(new coreApi.SpeechPlugin(options.speechPluginOptions));
      defaultPlugins.push(new proApi.TrailPlugin(options.trailPluginOptions));
      defaultPlugins.push(new proApi.ParticlePlugin(options.particlePluginOptions));
      defaultPlugins.push(new proApi.OutlinePlugin(options.outlinePluginOptions));
      defaultPlugins.push(new proApi.SpotlightPlugin(options.spotlightPluginOptions));
      defaultPlugins.push(new proApi.FloatingPlugin(options.floatingPluginOptions));
      defaultPlugins.push(new proApi.WaitForUserPlugin(options.waitForUserPluginOptions));
      defaultPlugins.push(
        new proApi.GeminiTTSPlugin({
          ...DEFAULT_GEMINI_TTS_OPTIONS,
          ...(options.geminiTTSPluginOptions ?? {}),
        }),
      );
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
    const proApi = ensureProLoaded();
    const cursor = new coreApi.Cursor(options.cursorOptions);

    installDefaultPlugins(cursor, coreApi, proApi, options);

    return createCursorHandle(cursor);
  }

  async function runCursorDemo(demo, options = {}) {
    const cursor = await createCursorDemo(options);

    if (typeof demo === 'function') {
      await demo(cursor, {
        core: window.Cursor,
        pro: window.CursorJsPro,
      });
    }

    return cursor;
  }

  window.createCursorDemo = createCursorDemo;
  window.runCursorDemo = runCursorDemo;

  console.log([
    '[cursor.js] DevTools demo helpers are ready.',
    '[cursor.js] Default setup installs SayPlugin, SpeechPlugin, and all Pro plugins.',
    'Create a cursor: const cursor = await createCursorDemo();',
    'Run a page-specific demo: await runCursorDemo(async (cursor) => {',
    '  await cursor.say("Hello!").wait(500).move("h1");',
    '});',
    'Optional Gemini key injection before pasting: window.__CURSOR_INTERNAL_GEMINI_TTS_LICENSE_KEY__ = "your-license-key";',
  ].join('\\n'));
})();`;

await mkdir(distDir, { recursive: true });
await writeFile(outputPath, snippet, 'utf8');

console.log(`Created ${outputPath}`);
console.log(
  embeddedInternalDemoLicenseKey
    ? 'Embedded internal Gemini TTS license key from apps/docs/.env.'
    : 'No internal Gemini TTS license key was found in apps/docs/.env; snippet will require a runtime override.',
);

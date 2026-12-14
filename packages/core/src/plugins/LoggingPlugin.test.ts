import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { Cursor } from '../core/Cursor.js';
import { LoggingPlugin, type LoggingPluginOptions } from './LoggingPlugin.js';

describe('LoggingPlugin & Plugin System', () => {
  it('should be able to install logging plugin and trigger hooks', async () => {
    // This test checks plugin hooks, not motion: an animated path from the viewport centre to
    // jsdom's zero-size elements takes about 10 s and would exceed the test timeout.
    const cursor = new Cursor({ humanize: false });
    const plugin = new LoggingPlugin();

    // Spy on the console or methods
    const installSpy = vi.spyOn(plugin, 'install');
    const moveSpy = vi.spyOn(plugin, 'onMoveStart');
    const clickSpy = vi.spyOn(plugin, 'onClickStart');
    const hoverSpy = vi.spyOn(plugin, 'onHoverStart');
    const typeSpy = vi.spyOn(plugin, 'onTypeStart');
    const destroySpy = vi.spyOn(plugin, 'onDestroy');

    cursor.use(plugin);

    expect(installSpy).toHaveBeenCalledWith(cursor);

    // Mock an element
    document.body.innerHTML = `
      <button id='btn'>Click</button>
      <input id='inp' type='text' />
    `;
    const btn = document.getElementById('btn')!;
    const inp = document.getElementById('inp') as HTMLInputElement;

    // Perform an action
    await cursor.click(btn).finished;
    await cursor.type(inp, 'hello').finished;

    // Add custom step test
    await cursor.addStep(async () => {
      // Custom action
    }).finished;

    cursor.destroy();

    expect(moveSpy).toHaveBeenCalled();
    expect(hoverSpy).toHaveBeenCalledWith(btn);
    expect(clickSpy).toHaveBeenCalledWith(btn);
    expect(typeSpy).toHaveBeenCalledWith('hello');
    expect(destroySpy).toHaveBeenCalled();
  });
});

describe('LoggingPlugin levels', () => {
  let output: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    output = [];
    for (const method of ['log', 'warn', 'error', 'debug', 'info'] as const) {
      vi.spyOn(console, method).mockImplementation((...args) => {
        const text = args.map((arg) => (arg instanceof Element ? `<${arg.id}>` : String(arg)));
        output.push(`${method}: ${text.join(' ').replace('[LoggingPlugin] ', '')}`);
      });
    }
    document.body.innerHTML = `
      <button id="ok"></button>
      <button id="off" disabled></button>
      <div style="display: none"><button id="hidden"></button></div>
    `;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  /** Runs a sequence with every kind of message and returns what the plugin wrote. */
  async function write(options?: LoggingPluginOptions) {
    const cursor = new Cursor({ humanize: false }).use(new LoggingPlugin(options));
    const clicks = cursor.click('#ok').click('#off').click('#hidden').finished;
    await vi.advanceTimersByTimeAsync(5000);
    await clicks;
    await cursor.click('#missing').finished.catch(() => {});
    cursor.destroy();
    return output;
  }

  const failure = 'error: A step failed: Error: Element not found: #missing';
  const warnings = [
    'warn: This element is disabled, so it gets no click: <off>',
    'warn: This element is hidden, so a person could not click it: <hidden>',
  ];

  it('shows everything by default, where browsers show it without a setting', async () => {
    const all = await write();

    expect(all[0]).toBe('log: Installed on Cursor instance.');
    expect(all.some((line) => line.startsWith('log: Moving to ('))).toBe(true);
    expect(all).toEqual(expect.arrayContaining(['log: Clicking on element: <ok>', failure]));
    expect(all.at(-1)).toBe('log: Destroyed. Cleaning up...');
    expect(all.filter((line) => /^(debug|info)/.test(line))).toEqual([]);

    const explicit = output.splice(0);
    expect(await write({ level: 'debug' })).toEqual(explicit);
  });

  it('shows what the cursor does, without the details, at info', async () => {
    expect(await write({ level: 'info' })).toEqual([
      'log: Hovering on element: <ok>',
      'log: Clicking on element: <ok>',
      'log: Hovering on element: <off>',
      'log: Clicking on element: <off>',
      warnings[0],
      'log: Hovering on element: <hidden>',
      'log: Clicking on element: <hidden>',
      warnings[1],
      failure,
    ]);
  });

  it('shows clicks that cannot work and failed steps at warn', async () => {
    expect(await write({ level: 'warn' })).toEqual([...warnings, failure]);
  });

  it('shows only failed steps at error', async () => {
    expect(await write({ level: 'error' })).toEqual([failure]);
  });

  it('reports a failure inside do() once, and nothing when the cursor is destroyed', async () => {
    const cursor = new Cursor({ humanize: false }).use(new LoggingPlugin({ level: 'error' }));
    await cursor.do((c) => c.click('#missing')).finished.catch(() => {});
    expect(output).toEqual([failure]);

    const running = cursor.wait(10_000).finished;
    cursor.destroy();
    await running;
    expect(output).toEqual([failure]);
  });
});

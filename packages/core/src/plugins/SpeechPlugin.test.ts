import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Cursor } from '../core/Cursor.js';
import { SayPlugin } from './SayPlugin.js';
import { SpeechPlugin } from './SpeechPlugin.js';

describe('SpeechPlugin', () => {
  let cursor: Cursor;
  let sayPlugin: SayPlugin;
  let speechPlugin: SpeechPlugin;

  beforeEach(() => {
    cursor = new Cursor();
    sayPlugin = new SayPlugin();
    speechPlugin = new SpeechPlugin();

    cursor.use(sayPlugin);
    cursor.use(speechPlugin);
  });

  afterEach(() => {
    cursor.destroy();
  });

  it('should be installed on cursor', () => {
    expect(speechPlugin.name).toBe('speech');
  });

  it('should have onBeforeSay hook when installed', () => {
    expect(sayPlugin.onBeforeSay).toBeDefined();
  });

  it('should configure with options', () => {
    const plugin = new SpeechPlugin({
      enabled: false,
      mode: 'interrupt',
      lang: 'tr-TR',
      rate: 0.8,
      pitch: 1.2,
      volume: 0.5,
    });

    expect(plugin.name).toBe('speech');
  });

  it('queues speech by default without waiting for the current line to finish once it starts', async () => {
    cursor.destroy();
    cursor = new Cursor();
    speechPlugin = new SpeechPlugin();
    cursor.use(speechPlugin);

    let finishFirstSpeech: (() => void) | undefined;
    const speakSpy = vi
      .spyOn(speechPlugin as any, 'speak')
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirstSpeech = resolve;
          }),
      )
      .mockResolvedValueOnce(undefined);

    await cursor.emitAsync('speech_requested', 'first line');
    expect(speakSpy).toHaveBeenCalledWith('first line', 'en-US');

    let secondStarted = false;
    const secondEmit = cursor.emitAsync('speech_requested', 'second line').then(() => {
      secondStarted = true;
    });

    await Promise.resolve();

    expect(secondStarted).toBe(false);
    expect(speakSpy).toHaveBeenCalledTimes(1);

    finishFirstSpeech?.();
    await secondEmit;

    expect(secondStarted).toBe(true);
    expect(speakSpy).toHaveBeenCalledWith('second line', 'en-US');
  });

  it('can interrupt active speech when configured', async () => {
    cursor.destroy();
    cursor = new Cursor();
    speechPlugin = new SpeechPlugin({ mode: 'interrupt' });
    cursor.use(speechPlugin);

    const cancel = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { cancel },
    });

    const speakSpy = vi.spyOn(speechPlugin as any, 'speak').mockResolvedValue(undefined);

    await cursor.emitAsync('speech_requested', 'first line');
    await cursor.emitAsync('speech_requested', 'second line');

    expect(cancel).toHaveBeenCalledTimes(2);
    expect(speakSpy).toHaveBeenCalledTimes(2);
  });

  it('lets Gemini TTS own speech requests when both plugins are installed', async () => {
    const fallbackSpy = vi.spyOn(speechPlugin, 'speakFallback').mockResolvedValue(undefined);

    cursor.use({
      name: 'gemini-tts',
      install: () => {},
    });

    await cursor.emitAsync('speech_requested', 'handled by Gemini TTS');

    expect(fallbackSpy).not.toHaveBeenCalled();
  });

  it('should work with Speak option in say', () => {
    // Just verify the hook is called - actual speech synthesis
    // requires browser APIs that are hard to mock
    const hook = sayPlugin.onBeforeSay;
    expect(hook).toBeDefined();
  });

  it('removes the speech_requested listener when destroyed', async () => {
    const speakSpy = vi.spyOn(speechPlugin as any, 'speak').mockResolvedValue(undefined);

    await cursor.emitAsync('speech_requested', 'before destroy');
    expect(speakSpy).toHaveBeenCalledTimes(1);

    cursor.removePlugin('speech');
    await cursor.emitAsync('speech_requested', 'after destroy');

    expect(speakSpy).toHaveBeenCalledTimes(1);
  });
});

describe('SpeechPlugin with the voice of the browser', () => {
  let cursor: Cursor;
  let voices: Array<{ name: string; lang: string }>;
  let spoken: Array<{ text: string; voice?: { name: string }; lang: string }>;
  let voicesChanged: Array<() => void>;

  beforeEach(() => {
    vi.useFakeTimers();
    spoken = [];
    voicesChanged = [];
    voices = [
      { name: 'Filipino', lang: 'fil-PH' },
      { name: 'Finnish', lang: 'fi-FI' },
      { name: 'American', lang: 'en-US' },
      { name: 'British', lang: 'en-GB' },
      { name: 'Turkish', lang: 'tr_TR' }, // Android writes it like this
    ];
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        onend?: () => void;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    const speechSynthesis = {
      cancel: vi.fn(),
      getVoices: () => voices,
      addEventListener: (_type: string, listener: () => void) => voicesChanged.push(listener),
      removeEventListener: vi.fn(),
      speak: (utterance: any) => {
        spoken.push(utterance);
        setTimeout(() => utterance.onend(), 10);
      },
    };
    vi.stubGlobal('speechSynthesis', speechSynthesis);
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: speechSynthesis,
    });
    vi.spyOn(console, 'debug').mockImplementation(() => {});
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (window as Partial<typeof window>).speechSynthesis;
  });

  async function say(
    text: string,
    options: ConstructorParameters<typeof SpeechPlugin>[0],
    line?: object,
  ) {
    cursor = new Cursor().use(new SpeechPlugin({ waitUntilFinished: true, ...options }));
    const done = vi.fn();
    void cursor.emitAsync('speech_requested', text, line).then(done);
    await vi.advanceTimersByTimeAsync(100);
    return done;
  }

  it.each([
    ['en-GB', 'British'],
    ['en-AU', 'American'],
    ['tr-TR', 'Turkish'],
    ['fi', 'Finnish'],
    ['ja-JP', 'Filipino'], // None fits, so it is the first one
  ])('speaks %s with the voice that fits best', async (lang, name) => {
    await say('Hello', { lang });

    expect(spoken[0].voice?.name).toBe(name);
    expect(spoken[0].lang).toBe(lang);
  });

  it('speaks a line in its own language', async () => {
    await say('Merhaba', { lang: 'en-US' }, { speech: { lang: 'tr-TR' } });

    expect(spoken[0]).toMatchObject({ lang: 'tr-TR', voice: { name: 'Turkish' } });
  });

  it('waits for voices that load late', async () => {
    const loaded = voices;
    voices = [];
    const done = await say('Hello', {});
    expect(spoken).toEqual([]);

    voices = loaded;
    voicesChanged.forEach((listener) => listener());
    await vi.advanceTimersByTimeAsync(100);

    expect(spoken).toHaveLength(1);
    expect(done).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(5000);
    expect(spoken).toHaveLength(1);
  });

  it('goes on in silence where there are no voices', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    voices = [];
    const done = await say('Hello', {});
    expect(done).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3000);

    expect(done).toHaveBeenCalledOnce();
    expect(spoken).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no voices'));
  });

  it('does not speak after it was destroyed while the voices were loading', async () => {
    const loaded = voices;
    voices = [];
    await say('Hello', {});

    cursor.destroy();
    voices = loaded;
    voicesChanged.forEach((listener) => listener());
    await vi.advanceTimersByTimeAsync(5000);

    expect(spoken).toEqual([]);
  });
});

class FakeAudio {
  static instances: FakeAudio[] = [];
  src: string;
  paused = true;
  onended: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;

  constructor(src: string) {
    this.src = src;
    FakeAudio.instances.push(this);
  }

  play() {
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }

  finish() {
    this.paused = true;
    this.onended?.();
  }
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// sha256('{"lang":"tr-TR","options":{"a":1,"style":"warm"},"text":"Merhaba","v":1,"voice":"Kore"}')
const MERHABA_KEY = '356af088bf80b722f6bcdd28aea1d804cbd53871bcd33aef736426cc161b1fcc';

describe('SpeechPlugin with TTS providers', () => {
  let cursor: Cursor;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    FakeAudio.instances = [];
    vi.stubGlobal('Audio', FakeAudio);
    cursor = new Cursor();
  });

  afterEach(() => {
    cursor.destroy();
    vi.unstubAllGlobals();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('plays audio from the first provider that returns a source', async () => {
    const first = vi.fn().mockResolvedValue(null);
    const second = vi.fn().mockResolvedValue('https://cdn.example.com/hello.mp3');
    const third = vi.fn().mockResolvedValue('https://cdn.example.com/unused.mp3');
    const plugin = new SpeechPlugin({ tts: [first, second, third] });
    const speakSpy = vi.spyOn(plugin as any, 'speak');
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello');

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).not.toHaveBeenCalled();
    expect(FakeAudio.instances.map((audio) => audio.src)).toEqual([
      'https://cdn.example.com/hello.mp3',
    ]);
    expect(speakSpy).not.toHaveBeenCalled();
  });

  it('passes text, language, voice, per-call speech options and a cache key to providers', async () => {
    const provider = vi.fn().mockResolvedValue(null);
    cursor.use(new SpeechPlugin({ tts: provider, lang: 'tr-TR', voice: 'Kore', fallback: false }));

    await cursor.emitAsync('speech_requested', 'Merhaba', {
      speech: { style: 'warm', a: 1, waitUntilFinished: true },
    });

    const request = provider.mock.calls[0][0];
    expect(request).toMatchObject({
      text: 'Merhaba',
      lang: 'tr-TR',
      voice: 'Kore',
      options: { style: 'warm', a: 1 },
      key: MERHABA_KEY,
    });
    expect(request.signal).toBeInstanceOf(AbortSignal);
  });

  it('lets a single call override the voice and language', async () => {
    const provider = vi.fn().mockResolvedValue(null);
    cursor.use(new SpeechPlugin({ tts: provider, lang: 'tr-TR', voice: 'Kore', fallback: false }));

    await cursor.emitAsync('speech_requested', 'Hello', {
      speech: { voice: 'Puck', lang: 'en-GB' },
    });

    expect(provider.mock.calls[0][0]).toMatchObject({ voice: 'Puck', lang: 'en-GB', options: {} });
  });

  it('falls back to the browser voice when every provider fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugin = new SpeechPlugin({ tts: vi.fn().mockRejectedValue(new Error('offline')) });
    const speakSpy = vi.spyOn(plugin as any, 'speak').mockResolvedValue(undefined);
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello');

    expect(speakSpy).toHaveBeenCalledWith('Hello', 'en-US');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stays silent when no provider has audio and fallback is false', async () => {
    const plugin = new SpeechPlugin({ tts: vi.fn().mockResolvedValue(null), fallback: false });
    const speakSpy = vi.spyOn(plugin as any, 'speak');
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello');

    expect(speakSpy).not.toHaveBeenCalled();
    expect(FakeAudio.instances).toHaveLength(0);
  });

  it('plays Blob and Response results through object URLs and revokes them afterwards', async () => {
    URL.createObjectURL = vi
      .fn()
      .mockReturnValueOnce('blob:first')
      .mockReturnValueOnce('blob:second');
    URL.revokeObjectURL = vi.fn();
    const provider = vi
      .fn()
      .mockResolvedValueOnce(new Blob([new Uint8Array([1, 2])], { type: 'audio/mpeg' }))
      .mockResolvedValueOnce(
        new Response(new Uint8Array([3]), { headers: { 'Content-Type': 'audio/wav' } }),
      );
    cursor.use(new SpeechPlugin({ tts: provider }));

    await cursor.emitAsync('speech_requested', 'one');
    FakeAudio.instances[0].finish();
    await flush();
    await cursor.emitAsync('speech_requested', 'two');
    FakeAudio.instances[1].finish();
    await flush();

    expect(FakeAudio.instances.map((audio) => audio.src)).toEqual(['blob:first', 'blob:second']);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:first');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:second');
  });

  it('marks the cursor element while audio is being fetched', async () => {
    let resolveAudio: (value: string) => void = () => {};
    const provider = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveAudio = resolve;
        }),
    );
    cursor.use(new SpeechPlugin({ tts: provider }));

    const pending = cursor.emitAsync('speech_requested', 'Hello');
    await vi.waitFor(() => expect(provider).toHaveBeenCalled());
    expect(cursor.cursor.el.classList.contains('cursor-js-tts-loading')).toBe(true);

    resolveAudio('https://cdn.example.com/hello.mp3');
    await pending;
    expect(cursor.cursor.el.classList.contains('cursor-js-tts-loading')).toBe(false);
  });

  it('waits for the audio to end when waitUntilFinished is set', async () => {
    cursor.use(
      new SpeechPlugin({ tts: vi.fn().mockResolvedValue('https://cdn.example.com/a.mp3') }),
    );

    let done = false;
    const pending = cursor
      .emitAsync('speech_requested', 'Hello', { waitUntilFinished: true })
      .then(() => {
        done = true;
      });
    await vi.waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
    expect(done).toBe(false);

    FakeAudio.instances[0].finish();
    await pending;
    expect(done).toBe(true);
  });

  it('skips providers when the line is not meant to be spoken', async () => {
    const provider = vi.fn().mockResolvedValue('https://cdn.example.com/a.mp3');
    cursor.use(new SpeechPlugin({ tts: provider }));

    await cursor.emitAsync('speech_requested', 'Hello', { speak: false });

    expect(provider).not.toHaveBeenCalled();
  });

  it('aborts the previous request in interrupt mode', async () => {
    const signals: AbortSignal[] = [];
    const provider = vi.fn(({ signal }: { signal: AbortSignal }) => {
      signals.push(signal);
      return signals.length === 1 ? new Promise<null>(() => {}) : Promise.resolve(null);
    });
    cursor.use(new SpeechPlugin({ tts: provider, mode: 'interrupt', fallback: false }));

    void cursor.emitAsync('speech_requested', 'first');
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    await cursor.emitAsync('speech_requested', 'second');

    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });

  it('does not start queued lines after the cursor is destroyed', async () => {
    cursor.use(
      new SpeechPlugin({ tts: vi.fn().mockResolvedValue('https://cdn.example.com/a.mp3') }),
    );

    await cursor.emitAsync('speech_requested', 'first');
    void cursor.emitAsync('speech_requested', 'second');
    await flush();
    expect(FakeAudio.instances).toHaveLength(1);

    cursor.destroy();
    await flush();

    expect(FakeAudio.instances).toHaveLength(1);
  });

  it('stops the narration and what waits behind it when the sequence is cancelled', async () => {
    const provider = vi.fn().mockResolvedValue('https://cdn.example.com/a.mp3');
    cursor.use(new SayPlugin()).use(new SpeechPlugin({ tts: provider, waitUntilFinished: true }));

    cursor.say('A long story');
    await vi.waitFor(() => expect(FakeAudio.instances).toHaveLength(1));
    void cursor.emitAsync('speech_requested', 'queued');
    await vi.waitFor(() => expect(provider).toHaveBeenCalledTimes(2));

    cursor.cancel();
    await cursor.finished;
    await flush();
    expect(FakeAudio.instances[0].paused).toBe(true);
    expect(FakeAudio.instances).toHaveLength(1);

    cursor.say('Something new');
    await vi.waitFor(() => expect(FakeAudio.instances).toHaveLength(2));
    expect(FakeAudio.instances[1].paused).toBe(false);
  });

  it('falls back to the browser voice when providers take longer than the timeout', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugin = new SpeechPlugin({ tts: () => new Promise(() => {}), timeout: 20 });
    const speakSpy = vi.spyOn(plugin as any, 'speak').mockResolvedValue(undefined);
    cursor.use(plugin);

    await cursor.emitAsync('speech_requested', 'Hello');

    expect(speakSpy).toHaveBeenCalledWith('Hello', 'en-US');
    warn.mockRestore();
  });

  it('aborts pending requests and stops audio when the cursor is destroyed', async () => {
    const signals: AbortSignal[] = [];
    const provider = vi
      .fn()
      .mockResolvedValueOnce('https://cdn.example.com/a.mp3')
      .mockImplementationOnce(({ signal }: { signal: AbortSignal }) => {
        signals.push(signal);
        return new Promise<null>(() => {});
      });
    cursor.use(new SpeechPlugin({ tts: provider, mode: 'overlap' }));

    await cursor.emitAsync('speech_requested', 'playing');
    void cursor.emitAsync('speech_requested', 'loading');
    // The speech key is hashed with crypto.subtle first, which can take more than one tick.
    await vi.waitFor(() => expect(signals).toHaveLength(1));

    cursor.destroy();

    expect(FakeAudio.instances[0].paused).toBe(true);
    expect(signals[0].aborted).toBe(true);
  });
});

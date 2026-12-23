import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SoundPlugin } from './SoundPlugin.js';
import type { Cursor } from '../core/Cursor.js';

describe('SoundPlugin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('window', {
      AudioContext: vi.fn().mockImplementation(function () {
        return {
          createOscillator: vi.fn(() => ({
            frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
          })),
          createGain: vi.fn(() => ({
            gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
          })),
          currentTime: 0,
          destination: {},
        };
      }),
    } as any);
    vi.stubGlobal(
      'Audio',
      vi.fn().mockImplementation(function () {
        return {
          play: vi.fn().mockResolvedValue(true),
          currentTime: 0,
          volume: 0.5,
        };
      }) as any,
    );
  });

  it('should initialize with default options', () => {
    const plugin = new SoundPlugin();
    expect(plugin.name).toBe('SoundPlugin');
  });

  it('should use Audio when urls are provided', () => {
    const plugin = new SoundPlugin({
      clickSoundUrl: 'click.mp3',
      typingSoundUrl: 'typing.mp3',
    });

    plugin.install({} as Cursor);

    expect(globalThis.Audio).toHaveBeenCalledWith('click.mp3');
    expect(globalThis.Audio).toHaveBeenCalledWith('typing.mp3');
  });

  it('should react to state change for sound volume', () => {
    const plugin = new SoundPlugin({
      clickSoundUrl: 'click.mp3',
      typingSoundUrl: 'typing.mp3',
      volume: 0.5,
    });
    plugin.install({} as Cursor);
    plugin.onStateChange({ sound: { volume: 0.8 } });

    expect((plugin as any).clickAudio.volume).toBe(0.8);
    expect((plugin as any).typingAudio.volume).toBe(0.8);
  });

  it('should play click sound on onClickStart', () => {
    const plugin = new SoundPlugin({ clickSoundUrl: 'click.mp3' });
    plugin.install({} as Cursor);
    plugin.onClickStart({} as Element);
    expect((plugin as any).clickAudio.play).toHaveBeenCalled();
  });

  it('is silent and closes its audio after it is destroyed', () => {
    const plugin = new SoundPlugin({ typingSoundUrl: 'typing.mp3' });
    const close = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('window', {
      AudioContext: class {
        close = close;
      },
    });
    plugin.install({} as Cursor);
    const typing = (plugin as any).typingAudio;
    typing.pause = vi.fn();
    plugin.onTypeStart('a');

    plugin.onDestroy();

    expect(typing.pause).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    typing.play.mockClear();
    plugin.onTypeStart('b');
    plugin.onClickStart({} as Element);
    plugin.onResume();
    expect(typing.play).not.toHaveBeenCalled();
  });

  describe('with a pack of recorded sounds', () => {
    type Name = 'mouse' | 'key' | 'space';
    let log: string[];
    const pack = {
      load: (name: Name) => log.push(`load ${name}`),
      press: (name: Name, options?: { volume?: number }) =>
        log.push(`press ${name} ${options?.volume}`),
      release: (name: Name, options?: { volume?: number }) =>
        log.push(`release ${name} ${options?.volume}`),
    };

    beforeEach(() => {
      log = [];
    });

    it('loads the sounds at once and makes no audio of its own', () => {
      new SoundPlugin({ pack, click: 'mouse', typing: 'key' }).install({} as Cursor);

      expect(log).toEqual(['load mouse', 'load key']);
      expect(window.AudioContext).not.toHaveBeenCalled();
    });

    it('plays the button when it goes down and when it comes up', () => {
      const plugin = new SoundPlugin({ pack, click: 'mouse', typing: 'key', volume: 0.3 });
      plugin.install({} as Cursor);
      log = [];

      plugin.onClickStart({} as Element);
      expect(log).toEqual([]);
      plugin.onPress();
      plugin.onRelease();

      expect(log).toEqual(['press mouse 0.3', 'release mouse 0.3']);
    });

    it('plays every key, with a sound of its own if you like', () => {
      const typing = (key: string) => (key === ' ' ? 'space' : 'key');
      const plugin = new SoundPlugin({ pack, click: 'mouse', typing });
      plugin.install({} as Cursor);
      expect(log).toEqual(['load mouse', 'load key', 'load space']);
      log = [];

      plugin.onTypeStart('a ');
      for (const key of ['a', ' ']) {
        plugin.onKeyDown(key);
        plugin.onKeyUp();
      }

      expect(log).toEqual([
        'press key 0.5',
        'release key 0.5',
        'press space 0.5',
        'release space 0.5',
      ]);
    });

    it('follows a new volume', () => {
      const plugin = new SoundPlugin({ pack, click: 'mouse' });
      plugin.install({} as Cursor);
      log = [];

      plugin.onStateChange({ sound: { volume: 0.1 } });
      plugin.onPress();

      expect(log).toEqual(['press mouse 0.1']);
    });

    it('leaves the sounds that are not in the pack as they were', () => {
      const plugin = new SoundPlugin({ pack, typing: 'key', clickSoundUrl: 'click.mp3' });
      plugin.install({} as Cursor);
      log = [];

      plugin.onClickStart({} as Element);
      plugin.onPress();
      plugin.onRelease();

      expect((plugin as any).clickAudio.play).toHaveBeenCalledOnce();
      expect(log).toEqual([]);
    });
  });

  it('should play typing sound on onTypeStart', () => {
    const plugin = new SoundPlugin({ typingSoundUrl: 'typing.mp3' });
    plugin.install({} as Cursor);
    plugin.onTypeStart?.('a');
    expect((plugin as any).typingAudio.play).toHaveBeenCalled();
  });
});

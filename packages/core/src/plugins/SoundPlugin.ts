import type { Cursor } from '../core/Cursor.js';
import type { CursorPlugin } from './CursorPlugin.js';

/**
 * Recorded sounds that have a press and a release. The `button-sounds` package fits as it is:
 * `import * as buttonSounds from 'button-sounds'`.
 */
export interface SoundPack<Name extends string = string> {
  load(name: Name): void;
  press(name: Name, options?: { volume?: number }): void;
  release(name: Name, options?: { volume?: number }): void;
}

export interface SoundPluginOptions<Name extends string = string> {
  /**
   * Volume from 0 to 1.
   * @default 0.5
   */
  volume?: number;
  /** A file for clicks, such as `/click.mp3`. */
  clickSoundUrl?: string;
  /** A file that is repeated while the cursor types, such as `/typing.mp3`. */
  typingSoundUrl?: string;
  /**
   * Makes a short sound where there is no file and no sound from a pack.
   * @default true
   */
  useSynthesizerFallback?: boolean;
  /** Where the sounds of `click` and `typing` come from, for example the `button-sounds` package. */
  pack?: SoundPack<Name>;
  /** The sound of the mouse button, from `pack`. It is heard when the button goes down and up. */
  click?: NoInfer<Name>;
  /**
   * The sound of the keys, from `pack`, or a function that picks one for each key, such as `a`,
   * a space or `Enter`.
   */
  typing?: NoInfer<Name> | ((key: string) => NoInfer<Name>);
}

/** Keys that often have a sound of their own. */
const SAMPLE_KEYS = ['a', ' ', 'Enter'];

export class SoundPlugin<Name extends string = string> implements CursorPlugin {
  name = 'SoundPlugin';
  private audioContext: AudioContext | null = null;
  private clickAudio: HTMLAudioElement | null = null;
  private typingAudio: HTMLAudioElement | null = null;
  /** The sound of the key that is down. */
  private keySound: Name | null = null;
  private options: SoundPluginOptions<Name>;

  constructor(options: SoundPluginOptions<Name> = {}) {
    this.options = { useSynthesizerFallback: true, volume: 0.5, ...options };
  }

  install(_cursor: Cursor) {
    if (typeof window !== 'undefined') {
      const { pack, click, typing } = this.options;
      if (pack) {
        const keys = typing ? SAMPLE_KEYS.map((key) => this.soundOf(key)) : [];
        for (const name of new Set([click, ...keys])) if (name) pack.load(name);
      }

      if (this.options.clickSoundUrl) {
        this.clickAudio = new Audio(this.options.clickSoundUrl);
        this.clickAudio.volume = this.options.volume as number;
      }

      if (this.options.typingSoundUrl) {
        this.typingAudio = new Audio(this.options.typingSoundUrl);
        this.typingAudio.volume = this.options.volume as number;
      }

      const isComplete = (this.clickAudio || this.packSound) && (this.typingAudio || this.packKeys);
      if (this.options.useSynthesizerFallback && !isComplete) {
        if (window.AudioContext || (window as any).webkitAudioContext) {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          this.audioContext = new AudioContextClass();
        }
      }
    }
  }

  onStateChange(newState: Record<string, any>) {
    if (newState.sound?.volume !== undefined) {
      this.options.volume = newState.sound.volume;
      if (this.clickAudio) this.clickAudio.volume = this.options.volume as number;
      if (this.typingAudio) this.typingAudio.volume = this.options.volume as number;
    }
  }

  private get packSound(): Name | undefined {
    return this.options.pack && this.options.click;
  }

  private get packKeys(): SoundPluginOptions<Name>['typing'] {
    return this.options.pack && this.options.typing;
  }

  private soundOf(key: string): Name | null {
    const typing = this.packKeys;
    return (typeof typing === 'function' ? typing(key) : typing) ?? null;
  }

  onPress() {
    if (this.packSound) this.options.pack?.press(this.packSound, { volume: this.options.volume });
  }

  onRelease() {
    if (this.packSound) this.options.pack?.release(this.packSound, { volume: this.options.volume });
  }

  onKeyDown(key: string) {
    this.keySound = this.soundOf(key);
    if (this.keySound) this.options.pack?.press(this.keySound, { volume: this.options.volume });
  }

  onKeyUp() {
    if (this.keySound) this.options.pack?.release(this.keySound, { volume: this.options.volume });
    this.keySound = null;
  }

  onClickStart(_target: Element) {
    if (this.packSound) return;
    if (this.clickAudio) {
      this.clickAudio.currentTime = 0;
      this.clickAudio.play().catch(() => {});
      return;
    }
    this.playSynthesizer(600, 50, 0.02);
  }

  onTypeStart(_text: string) {
    if (this.packKeys) return;
    if (this.typingAudio) {
      this.typingAudio.currentTime = 0;
      this.typingAudio.loop = true;
      this.typingAudio.play().catch(() => {});
      return;
    }
    this.playSynthesizer(300, 100, 0.01);
  }

  onTypeEnd() {
    if (this.typingAudio) {
      this.typingAudio.pause();
      this.typingAudio.currentTime = 0;
    }
  }

  onDestroy() {
    this.clickAudio?.pause?.();
    this.typingAudio?.pause();
    this.audioContext?.close().catch(() => {});
    this.clickAudio = this.typingAudio = this.audioContext = null;
  }

  onPause() {
    if (this.clickAudio && !this.clickAudio.paused) {
      this.clickAudio.pause();
    }
    if (this.typingAudio && !this.typingAudio.paused) {
      this.typingAudio.pause();
    }
    if (this.audioContext && this.audioContext.state === 'running') {
      this.audioContext.suspend().catch(() => {});
    }
  }

  onResume() {
    // We optionally resume typing sound if it was paused. The click sound is usually too short.
    if (this.typingAudio && this.typingAudio.currentTime > 0) {
      this.typingAudio.play().catch(() => {});
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
  }

  private playSynthesizer(startFreq: number, endFreq: number, duration: number) {
    if (!this.audioContext || !this.options.useSynthesizerFallback) return;

    const volume = this.options.volume ?? 0.5;
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(startFreq, this.audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      endFreq,
      this.audioContext.currentTime + duration,
    );

    gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + duration);
  }
}

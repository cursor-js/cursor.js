import type { Cursor } from '@cursor.js/core';

declare module '@cursor.js/core' {
  interface SayOptions {
    geminiTts?: {
      waitUntilFinished?: boolean;
      [key: string]: any;
    };
  }
}

export interface GeminiTTSOptions {
  speaker: string;
  style: string;
  model: string;
  language: string;
  licenseKey?: string;
  /** Wait for the speech to finish before proceeding to the next step. (default: false) */
  waitUntilFinished?: boolean;
}

export class GeminiTTSPlugin {
  name = 'gemini-tts';
  private options: Required<Omit<GeminiTTSOptions, 'licenseKey'>> & { licenseKey?: string };
  // @ts-ignore
  private _audioContext: AudioContext | null = null;
  // @ts-ignore
  private _currentSource: AudioBufferSourceNode | null = null;
  private apiEndpoint: string;

  constructor(options: GeminiTTSOptions) {
    this.options = {
      waitUntilFinished: false,
      ...options,
    };
    this.apiEndpoint =
      typeof window !== 'undefined' && window.location.hostname === 'localhost'
        ? 'http://localhost:3000/api/tts'
        : 'https://www.cursorjs.com/api/tts';
  }

  install(cursor: Cursor) {
    const sayPlugin = cursor.getPlugin('say') as any;
    if (!sayPlugin) {
      console.warn('GeminiTTSPlugin: Devreye giremedi çünkü SayPlugin bulunamadı.');
      return;
    }

    sayPlugin.onBeforeSay = async (text: string, options?: any) => {
      // UI'a "Ses üretiliyor" bildirimi göster
      this.showLoadingIndicator(cursor);

      try {
        const url = await this.fetchAudio(text);
        this.hideLoadingIndicator(cursor);

        // Ses üretildikten sonra oynat
        const playPromise = this.playAudio(url);

        // Eğer sesin bitmesini beklemek isteniyorsa bekle
        const waitUntilFinished =
          options?.geminiTts?.waitUntilFinished ?? this.options.waitUntilFinished;
        if (waitUntilFinished) {
          await playPromise;
        } else {
          playPromise.catch((e) => console.error('[GeminiTTSPlugin]', e));
        }
      } catch (error) {
        console.error('Gemini TTS hatası:', error);
        this.hideLoadingIndicator(cursor);
      }
    };
  }

  private async fetchAudio(text: string): Promise<string> {
    const response = await fetch(this.apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        speaker: this.options.speaker,
        style: this.options.style,
        language: this.options.language,
        model: this.options.model,
        licenseKey: this.options.licenseKey,
      }),
    });

    if (!response.ok) {
      throw new Error(`API Hatası: ${response.statusText}`);
    }

    const data = await response.json();
    return data.url;
  }

  private playAudio(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);

      // Store reference so we can pause/resume it
      (this as any)._currentAudioElement = audio;

      audio.onended = () => {
        (this as any)._currentAudioElement = null;
        resolve();
      };
      audio.onerror = (e) => {
        (this as any)._currentAudioElement = null;
        reject(e);
      };
      audio.play().catch(reject);
    });
  }

  onPause() {
    if ((this as any)._currentAudioElement && !(this as any)._currentAudioElement.paused) {
      (this as any)._currentAudioElement.pause();
    }
  }

  onResume() {
    if ((this as any)._currentAudioElement && (this as any)._currentAudioElement.paused) {
      (this as any)._currentAudioElement.play().catch(() => {});
    }
  }

  private showLoadingIndicator(cursor: Cursor) {
    if (cursor && cursor.cursor && cursor.cursor.el) {
      cursor.cursor.el.classList.add('cursor-js-tts-loading');
    }
  }

  private hideLoadingIndicator(cursor: Cursor) {
    if (cursor && cursor.cursor && cursor.cursor.el) {
      cursor.cursor.el.classList.remove('cursor-js-tts-loading');
    }
  }
}

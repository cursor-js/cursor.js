import type { Cursor } from '../core/Cursor.js';
import { isVisible } from '../core/targets.js';
import type { CursorPlugin } from './CursorPlugin.js';

export interface LoggingPluginOptions {
  /**
   * The least important messages to show. `'debug'` shows everything. `'info'` shows what the cursor
   * does, without movements. `'warn'` shows clicks that cannot work or go to something else, and
   * steps that failed. `'error'` shows only steps that failed.
   * @default 'debug'
   */
  level?: 'debug' | 'info' | 'warn' | 'error';
}

type Level = NonNullable<LoggingPluginOptions['level']>;

const LEVELS: Level[] = ['debug', 'info', 'warn', 'error'];

export class LoggingPlugin implements CursorPlugin {
  name = 'LoggingPlugin';
  private readonly level: Level;

  constructor(options: LoggingPluginOptions = {}) {
    this.level = options.level ?? 'debug';
  }

  install(_cursor: Cursor) {
    this.write('debug', 'Installed on Cursor instance.');
  }

  onMoveStart(x: number, y: number) {
    this.write('debug', `Moving to (${x}, ${y})`);
  }

  onClickStart(target: Element) {
    this.write('info', 'Clicking on element:', target);

    if (target.matches(':disabled')) {
      this.write('warn', 'This element is disabled, so it gets no click:', target);
    } else if (!isVisible(target)) {
      this.write('warn', 'This element is hidden, so a person could not click it:', target);
    }
  }

  onMiss(target: Element, touched: Element) {
    this.write('warn', 'Something covers this element and gets the press:', target, touched);
  }

  onHoverStart(target: Element) {
    this.write('info', 'Hovering on element:', target);
  }

  onTypeStart(text: string) {
    this.write('info', `Typing text: "${text}"`);
  }

  onError(error: unknown) {
    this.write('error', 'A step failed:', error);
  }

  onDestroy() {
    this.write('debug', 'Destroyed. Cleaning up...');
  }

  private write(level: Level, message: string, ...details: unknown[]) {
    if (LEVELS.indexOf(level) < LEVELS.indexOf(this.level)) return;

    // Browsers hide console.debug() by default, so the lower levels use console.log().
    const method = level === 'warn' || level === 'error' ? level : 'log';
    console[method](`[LoggingPlugin] ${message}`, ...details);
  }
}

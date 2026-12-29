import { focusedElement, windowOf } from './dom.js';
import { EventDispatcher } from './EventDispatcher.js';

type TextField = HTMLInputElement | HTMLTextAreaElement;

/** The inputs that have a maximum length. Browsers ignore it for the others. */
const LIMITED = 'textarea, input:not([type]), ' + inputs('text search url tel email password');

function inputs(types: string): string {
  return types
    .split(' ')
    .map((type) => `input[type="${type}"]`)
    .join(', ');
}

function isTextField(element: Element): element is TextField {
  return /^(input|textarea)$/i.test(element.tagName);
}

/** The name of the key that writes a character. */
function keyFor(character: string): string {
  return { '\n': 'Enter', '\t': 'Tab' }[character] ?? character;
}

/** The keys that have a name, with the old `keyCode` that some pages still read. */
const NAMED_KEYS: Record<string, number> = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Escape: 27,
  PageUp: 33,
  PageDown: 34,
  End: 35,
  Home: 36,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Insert: 45,
  Delete: 46,
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 112 + i])),
};

/** The keys with a sign on a US keyboard. */
const SIGNS: Record<string, [code: string, keyCode: number]> = {
  ' ': ['Space', 32],
  ';': ['Semicolon', 186],
  '=': ['Equal', 187],
  ',': ['Comma', 188],
  '-': ['Minus', 189],
  '.': ['Period', 190],
  '/': ['Slash', 191],
  '`': ['Backquote', 192],
  '[': ['BracketLeft', 219],
  '\\': ['Backslash', 220],
  ']': ['BracketRight', 221],
  "'": ['Quote', 222],
};

const MODIFIERS: Record<string, { keyCode: number; flag: keyof EventModifierInit }> = {
  Shift: { keyCode: 16, flag: 'shiftKey' },
  Control: { keyCode: 17, flag: 'ctrlKey' },
  Alt: { keyCode: 18, flag: 'altKey' },
  Meta: { keyCode: 91, flag: 'metaKey' },
};

/** Whether a name is in one of the tables above, and not only on every object, as `constructor`. */
const has = (table: object, name: string) => Object.prototype.hasOwnProperty.call(table, name);

function describeKey(key: string): KeyboardEventInit {
  const upper = key.toUpperCase();
  const [code, keyCode] = /^[A-Z]$/.test(upper)
    ? [`Key${upper}`, upper.charCodeAt(0)]
    : /^\d$/.test(key)
      ? [`Digit${key}`, key.charCodeAt(0)]
      : has(MODIFIERS, key)
        ? [`${key}Left`, MODIFIERS[key].keyCode]
        : has(NAMED_KEYS, key)
          ? [key, NAMED_KEYS[key]]
          : (SIGNS[key] ?? ['', 0]);

  return { key, code, keyCode, shiftKey: /^[A-Z]$/.test(key) };
}

function fireKey(
  element: Element,
  type: 'keydown' | 'keypress' | 'keyup',
  key: string,
  modifiers: EventModifierInit = {},
): boolean {
  const init = {
    ...describeKey(key),
    ...modifiers,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  if (type !== 'keypress') return send(element, type, init);

  // Here the codes are those of the character. React skips the event without one.
  const charCode = key === 'Enter' ? 13 : key.charCodeAt(0);
  init.keyCode = charCode;
  // Safari acts on these two also when a script sends them: it scrolls the page or submits the form.
  // It looks at the code that the event was created with, and the page at the one that is added.
  return key === ' ' || key === 'Enter'
    ? send(element, type, init, { charCode })
    : send(element, type, { ...init, charCode });
}

function send(element: Element, type: string, init: KeyboardEventInit, added = {}): boolean {
  const event = new (windowOf(element).KeyboardEvent)(type, init);
  for (const [name, value] of Object.entries(added)) Object.defineProperty(event, name, { value });
  return element.dispatchEvent(event);
}

/**
 * Presses a key such as `Escape` or `Control+k` where the focus is. Returns the key without its
 * modifiers and the function that lets all of them go.
 */
export function pressKeys(keys: string): { key: string; release: () => void } {
  const [, names, last] = /^((?:\w+\+)*)([^+]+|\+)$/.exec(keys) ?? [];
  const modifiers = names?.split('+').filter(Boolean) ?? [];
  const isKnown = last && (last.length === 1 || last === 'Space' || has(NAMED_KEYS, last));
  if (!isKnown || modifiers.some((name) => !has(MODIFIERS, name))) {
    throw new Error(`key() does not know "${keys}". Examples: "Escape", "ArrowDown", "Control+k".`);
  }

  // With a modifier, only Shift says whether a letter is a capital.
  let key = last === 'Space' ? ' ' : last;
  if (modifiers.length > 0 && key.length === 1) {
    key = modifiers.includes('Shift') ? key.toUpperCase() : key.toLowerCase();
  }

  const held: EventModifierInit = {};
  for (const name of modifiers) {
    held[MODIFIERS[name].flag as 'shiftKey'] = true;
    fireKey(focusedElement(), 'keydown', name, held);
  }
  fireKey(focusedElement(), 'keydown', key, held);

  return {
    key,
    release() {
      fireKey(focusedElement(), 'keyup', key, held);
      for (const name of [...modifiers].reverse()) {
        held[MODIFIERS[name].flag as 'shiftKey'] = false;
        fireKey(focusedElement(), 'keyup', name, held);
      }
    },
  };
}

/** Writes into a field or an editable element, one key at a time, as a person does. */
export interface Keyboard {
  /** Presses the key of a character and returns the function that lets it go. */
  press(character: string): { key: string; release: () => void };
  /** Whether a person has written there in the meantime. The text is theirs from then on. */
  isTakenOver(): boolean;
  /** Puts the keyboard away. The page learns that the text is complete, unless a person goes on. */
  finish(): void;
}

/** A keyboard for an element, or `null` when nothing can be written there. */
export function createKeyboard(element: Element): Keyboard | null {
  const write = isTextField(element)
    ? fieldWriter(element)
    : (element as HTMLElement).isContentEditable
      ? editorWriter(element)
      : null;
  if (!write || element.matches(':disabled')) return null;

  let hasWritten = false;
  let isPressing = false;
  let isTakenOver = false;
  // Browsers trust only what a person writes, and what execCommand() does for the editor writer.
  const notice = (event: Event) => {
    if (event.isTrusted && !isPressing) isTakenOver = true;
  };
  element.addEventListener('input', notice);

  return {
    press(character) {
      const key = keyFor(character);
      isPressing = true;
      try {
        // The page can refuse a key, for example to keep letters out of a field for numbers.
        const isAllowed = () =>
          fireKey(element, 'keydown', key) && fireKey(element, 'keypress', key);
        if (write(character, isAllowed)) hasWritten = true;
      } finally {
        isPressing = false;
      }
      return { key, release: () => void fireKey(element, 'keyup', key) };
    },
    isTakenOver: () => isTakenOver,
    finish() {
      element.removeEventListener('input', notice);
      // For a person who took over, the browser does this when they leave the field.
      if (hasWritten && !isTakenOver && isTextField(element)) {
        EventDispatcher.triggerChangeEvent(element);
      }
    },
  };
}

/** Writes a character when `isAllowed`, which asks the page, says so. Returns whether it did. */
type Writer = (character: string, isAllowed: () => boolean) => boolean;

function fieldWriter(field: TextField): Writer {
  // Remembered, because React can set the old value again while the cursor is paused.
  let text = field.value;

  return (character, isAllowed) => {
    const before = field.value;
    const canWrite = () => {
      const isFull =
        field.matches(LIMITED) &&
        field.maxLength >= 0 &&
        text.length + character.length > field.maxLength;
      return !field.readOnly && !isFull;
    };

    if (!isAllowed() || !canWrite() || !EventDispatcher.triggerBeforeInput(field, character)) {
      // The page can also write something itself instead, as code editors do for a new line.
      if (field.value !== before) text = field.value;
      return false;
    }

    text += character;
    EventDispatcher.triggerInputEvent(field, text, character);
    return true;
  };
}

function editorWriter(editor: Element): Writer {
  const page = editor.ownerDocument;
  const selection = page.getSelection();
  selection?.selectAllChildren(editor);
  selection?.collapseToEnd();

  // The only way to write as a person does: the browser sends the input events, and editors such as
  // ProseMirror and Lexical understand them.
  return (character, isAllowed) => {
    if (!isAllowed()) return false;
    if (character === '\n') return page.execCommand('insertParagraph');
    return page.execCommand('insertText', false, character);
  };
}

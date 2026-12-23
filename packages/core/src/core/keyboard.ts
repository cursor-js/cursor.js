import { windowOf } from './dom.js';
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

function describeKey(key: string): KeyboardEventInit {
  const upper = key.toUpperCase();
  const [code, keyCode] = /^[A-Z]$/.test(upper)
    ? [`Key${upper}`, upper.charCodeAt(0)]
    : /^\d$/.test(key)
      ? [`Digit${key}`, key.charCodeAt(0)]
      : ({ ' ': ['Space', 32], Enter: ['Enter', 13], Tab: ['Tab', 9] }[key] ?? ['', 0]);

  return { key, code: String(code), keyCode: Number(keyCode), shiftKey: /^[A-Z]$/.test(key) };
}

function fireKey(element: Element, type: 'keydown' | 'keypress' | 'keyup', key: string): boolean {
  const init = { ...describeKey(key), bubbles: true, cancelable: true, composed: true };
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

/** Writes into a field or an editable element, one key at a time, as a person does. */
export interface Keyboard {
  /** Presses the key of a character and returns the function that lets it go. */
  press(character: string): { key: string; release: () => void };
}

/** A keyboard for an element, or `null` when nothing can be written there. */
export function createKeyboard(element: Element): Keyboard | null {
  const write = isTextField(element)
    ? fieldWriter(element)
    : (element as HTMLElement).isContentEditable
      ? editorWriter(element)
      : null;
  if (!write || element.matches(':disabled')) return null;

  return {
    press(character) {
      const key = keyFor(character);
      write(
        character,
        // The page can refuse a key, for example to keep letters out of a field for numbers.
        () => fireKey(element, 'keydown', key) && fireKey(element, 'keypress', key),
      );
      return { key, release: () => void fireKey(element, 'keyup', key) };
    },
  };
}

/** Writes a character when `isAllowed`, which asks the page, says so. */
type Writer = (character: string, isAllowed: () => boolean) => void;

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
      return;
    }

    text += character;
    EventDispatcher.triggerInputEvent(field, text, character);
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
    if (!isAllowed()) return;
    if (character === '\n') page.execCommand('insertParagraph');
    else page.execCommand('insertText', false, character);
  };
}

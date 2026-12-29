import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';

describe('Cursor.type()', () => {
  let cursor: Cursor;
  let log: string[];
  const field = () => document.querySelector<HTMLInputElement>('#field')!;

  function record(element: Element) {
    for (const type of ['keydown', 'keypress', 'beforeinput', 'input', 'keyup']) {
      element.addEventListener(type, (event) => {
        const { key, data, inputType } = event as KeyboardEvent & InputEvent;
        log.push([type, key ?? data, inputType].filter((part) => part !== undefined).join(' '));
      });
    }
  }

  beforeEach(() => {
    log = [];
    document.body.innerHTML = '<input id="field" /><div id="editor"></div>';
    Element.prototype.scrollIntoView = vi.fn();
    cursor = new Cursor({ humanize: false });
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('sends the events of a keyboard for every letter', async () => {
    record(field());

    await cursor.type('#field', 'aB', { delay: 1 }).finished;

    expect(log).toEqual([
      'keydown a',
      'keypress a',
      'beforeinput a insertText',
      'input a insertText',
      'keyup a',
      'keydown B',
      'keypress B',
      'beforeinput B insertText',
      'input B insertText',
      'keyup B',
    ]);
    expect(field().value).toBe('aB');
  });

  it('describes the keys', async () => {
    document.body.innerHTML = '<textarea id="field"></textarea>';
    const keys: Array<Partial<KeyboardEvent>> = [];
    field().addEventListener('keydown', (event) => {
      const { key, code, keyCode, shiftKey, bubbles, composed } = event;
      keys.push({ key, code, keyCode, shiftKey, bubbles, composed });
    });

    await cursor.type('#field', 'aB1 \n?', { delay: 0 }).finished;

    const common = { bubbles: true, composed: true, shiftKey: false };
    expect(keys).toEqual([
      { ...common, key: 'a', code: 'KeyA', keyCode: 65 },
      { ...common, key: 'B', code: 'KeyB', keyCode: 66, shiftKey: true },
      { ...common, key: '1', code: 'Digit1', keyCode: 49 },
      { ...common, key: ' ', code: 'Space', keyCode: 32 },
      { ...common, key: 'Enter', code: 'Enter', keyCode: 13 },
      { ...common, key: '?', code: '', keyCode: 0 },
    ]);
    expect(field().value).toBe('aB1 \n?');
  });

  it('tells the page the character of a key, but not Safari, which would scroll or submit', async () => {
    document.body.innerHTML = '<textarea id="field"></textarea>';
    const native = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, 'charCode')!;
    const codes: Array<[key: string, page: number, browser: number]> = [];
    field().addEventListener('keypress', (event) => {
      codes.push([event.key, event.charCode, native.get!.call(event)]);
    });

    await cursor.type('#field', 'a \n', { delay: 0 }).finished;

    expect(codes).toEqual([
      ['a', 97, 97],
      [' ', 32, 0],
      ['Enter', 13, 0],
    ]);
  });

  it.each(['keydown', 'keypress', 'beforeinput'])(
    'leaves out a letter when the page cancels its %s',
    async (type) => {
      field().addEventListener(type, (event) => {
        const { key, data } = event as KeyboardEvent & InputEvent;
        if ((key ?? data) === 'b') event.preventDefault();
      });

      await cursor.type('#field', 'abc', { delay: 1 }).finished;

      expect(field().value).toBe('ac');
    },
  );

  it('goes on from what the page wrote itself for a key', async () => {
    document.body.innerHTML = '<textarea id="field"></textarea>';
    // Code editors do this to indent the new line, and fields with a mask to format a number.
    field().addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      field().value += '\n  ';
    });

    await cursor.type('#field', 'a\nb', { delay: 1 }).finished;

    expect(field().value).toBe('a\n  b');
  });

  it('holds a key down for a moment', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const times: Record<string, number> = {};
    for (const type of ['keydown', 'keyup']) {
      field().addEventListener(type, () => (times[type] = performance.now()));
    }

    cursor.type('#field', 'a', { delay: 200 });
    await vi.advanceTimersByTimeAsync(3000);

    expect(times.keyup - times.keydown).toBeGreaterThan(40);
    expect(times.keyup - times.keydown).toBeLessThan(200);
  });

  it('lets the key go when it is destroyed while the key is down', async () => {
    vi.useFakeTimers();
    record(field());
    field().addEventListener('keydown', () => setTimeout(() => cursor.destroy(), 20));

    cursor.type('#field', 'abc', { delay: 1000 });
    await vi.advanceTimersByTimeAsync(10_000);

    expect(log.filter((entry) => entry.startsWith('key'))).toEqual([
      'keydown a',
      'keypress a',
      'keyup a',
    ]);
  });

  it('writes nothing into a field that is read-only or disabled', async () => {
    field().readOnly = true;
    record(field());
    await cursor.type('#field', 'a', { delay: 1 }).finished;
    expect(field().value).toBe('');
    expect(log).toEqual(['keydown a', 'keypress a', 'keyup a']);

    log = [];
    field().readOnly = false;
    field().disabled = true;
    await cursor.type('#field', 'a', { delay: 1 }).finished;
    expect(field().value).toBe('');
    expect(log).toEqual([]);
  });

  it('stops at the maximum length', async () => {
    field().maxLength = 3;
    field().value = 'x';

    await cursor.type('#field', 'abcd', { delay: 1 }).finished;

    expect(field().value).toBe('xab');
  });

  it('ignores a maximum length where browsers do', async () => {
    field().type = 'number';
    field().maxLength = 2;

    await cursor.type('#field', '1234', { delay: 1 }).finished;

    expect(field().value).toBe('1234');
  });

  it('types without a pause when the delay is 0', async () => {
    vi.useFakeTimers();
    cursor.click('#field');
    await vi.advanceTimersByTimeAsync(2000);

    cursor.type('#field', 'abcdefghij', { delay: 0 });
    await vi.advanceTimersByTimeAsync(600); // The click takes most of it

    expect(field().value).toBe('abcdefghij');
  });

  it('tells the page once, at the end, that the text has changed', async () => {
    const changes: string[] = [];
    field().addEventListener('change', () => changes.push(field().value));

    await cursor.type('#field', 'abc', { delay: 1 }).finished;
    expect(changes).toEqual(['abc']);

    // Nothing was written, so there is nothing to tell.
    field().readOnly = true;
    await cursor.type('#field', 'd', { delay: 1 }).finished;
    expect(changes).toEqual(['abc']);
  });

  it('tells the page also when the typing is cancelled', async () => {
    const changes: string[] = [];
    field().addEventListener('change', () => changes.push(field().value));
    field().addEventListener('input', () => cursor.cancel(), { once: true });

    await cursor.type('#field', 'abc', { delay: 1 }).finished;

    expect(changes).toEqual(['a']);
  });

  describe('when a person writes in the meantime', () => {
    /** A script cannot make a trusted event, so the listener of the cursor gets a description. */
    function listenAsPerson(element: Element) {
      const listeners: EventListener[] = [];
      const add = element.addEventListener.bind(element);
      vi.spyOn(element, 'addEventListener').mockImplementation(
        (type: string, listener: unknown, options?: unknown) => {
          if (type === 'input') listeners.push(listener as EventListener);
          add(type, listener as EventListener, options as AddEventListenerOptions);
        },
      );
      return () => listeners.forEach((listen) => listen({ isTrusted: true } as Event));
    }

    it('stops and leaves the field to them', async () => {
      const changes = vi.fn();
      const writeAsPerson = listenAsPerson(field());
      field().addEventListener('change', changes);
      field().addEventListener('keyup', (event) => {
        if (event.key !== 'b') return;
        field().value += 'XYZ';
        writeAsPerson();
      });
      const after = vi.fn();

      await cursor.type('#field', 'abcdef', { delay: 1 }).do(after).finished;

      expect(field().value).toBe('abXYZ');
      expect(after).toHaveBeenCalledOnce();
      // The browser sends it when the person leaves the field.
      expect(changes).not.toHaveBeenCalled();
    });

    it('goes on when a script of the page changed the field', async () => {
      field().addEventListener('keyup', () => field().dispatchEvent(new Event('input')));
      await cursor.type('#field', 'abc', { delay: 1 }).finished;
      expect(field().value).toBe('abc');
    });

    it('does not take its own letters in an editor for those of a person', async () => {
      const editor = document.querySelector<HTMLElement>('#editor')!;
      Object.defineProperty(editor, 'isContentEditable', { value: true });
      const writeAsPerson = listenAsPerson(editor);
      let written = '';
      // The browser sends trusted events for this command.
      document.execCommand = (_command, _showUI, value) => {
        written += value;
        writeAsPerson();
        return true;
      };
      await cursor.type('#editor', 'abc', { delay: 1 }).finished;
      expect(written).toBe('abc');

      editor.addEventListener('keyup', () => writeAsPerson());
      await cursor.type('#editor', 'def', { delay: 1 }).finished;
      expect(written).toBe('abcd');
      delete (document as Partial<Document>).execCommand;
    });
  });

  it('writes at the end of an editable element', async () => {
    const editor = document.querySelector<HTMLElement>('#editor')!;
    editor.innerHTML = '<p>Hi</p>';
    // jsdom knows neither of them.
    Object.defineProperty(editor, 'isContentEditable', { value: true });
    const commands: Array<[string, string | undefined]> = [];
    const carets: Array<Node | null> = [];
    document.execCommand = (command, _showUI, value) => {
      commands.push([command, value]);
      carets.push(document.getSelection()!.anchorNode);
      return true;
    };
    record(editor);

    await cursor.type('#editor', 'a\n', { delay: 1 }).finished;

    expect(commands).toEqual([
      ['insertText', 'a'],
      ['insertParagraph', undefined],
    ]);
    expect(editor.contains(carets[0])).toBe(true);
    expect(document.getSelection()!.isCollapsed).toBe(true);
    // The browser sends the input events itself.
    expect(log).toEqual([
      'keydown a',
      'keypress a',
      'keyup a',
      'keydown Enter',
      'keypress Enter',
      'keyup Enter',
    ]);
    delete (document as Partial<Document>).execCommand;
  });
});

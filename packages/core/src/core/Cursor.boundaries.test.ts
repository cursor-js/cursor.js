import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor.js';
import { isOutOfView } from './targets.js';

/** Elements that are not in the tree of the page itself: in a shadow root or in a frame. */
describe('Cursor across boundaries', () => {
  let cursor: Cursor;

  beforeEach(() => {
    document.body.innerHTML = '';
    Element.prototype.scrollIntoView = vi.fn();
    cursor = new Cursor({ humanize: false, startPoint: { x: 0, y: 0 } });
  });

  afterEach(() => {
    cursor.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  describe('a shadow root', () => {
    let host: HTMLElement;
    let root: ShadowRoot;

    beforeEach(() => {
      host = document.createElement('div');
      document.body.append(host);
      root = host.attachShadow({ mode: 'open' });
      root.innerHTML = '<label><input /></label><button></button>';
    });

    it('keeps the focus in a field', async () => {
      const input = root.querySelector('input')!;
      const blurred = vi.fn();
      input.addEventListener('blur', blurred);
      // In a browser this takes the focus off the field. jsdom does not do that.
      vi.spyOn(host, 'blur').mockImplementation(blurred);

      await cursor.type(() => input, 'ab', { delay: 1 }).finished;

      expect(root.activeElement).toBe(input);
      expect(blurred).not.toHaveBeenCalled();
      expect(input.value).toBe('ab');
    });

    it('focuses the host when nothing in it can have focus', async () => {
      host.tabIndex = 0;
      const label = root.querySelector('label')!;

      await cursor.click(() => label).finished;

      expect(document.activeElement).toBe(host);
    });

    it('enters the host once and stays in it on the way to the next control', async () => {
      const log: string[] = [];
      host.addEventListener('mouseenter', () => log.push('enter'));
      host.addEventListener('mouseleave', () => log.push('leave'));

      await cursor
        .hover(() => root.querySelector('input'))
        .hover(() => root.querySelector('button')).finished;

      expect(log).toEqual(['enter']);
    });
  });

  it('goes on when a link is removed as soon as it is pressed', async () => {
    // A link has a `host` as well, but it is the name of a server.
    document.body.innerHTML = '<a href="https://example.com/">Link</a><button></button>';
    const link = document.querySelector('a')!;
    link.addEventListener('mousedown', () => link.remove());

    await cursor.click('a').click('button').finished;

    expect(document.activeElement).toBe(document.querySelector('button'));
  });

  describe('a frame of the same origin', () => {
    let frame: HTMLIFrameElement;
    let button: HTMLButtonElement;
    const inFrame = (selector: string) => () =>
      frame.contentDocument!.querySelector<HTMLElement>(selector);

    beforeEach(() => {
      frame = document.createElement('iframe');
      document.body.append(frame);
      frame.getBoundingClientRect = () => new DOMRect(200, 100, 400, 300);
      Object.defineProperty(frame, 'clientLeft', { value: 2 });
      Object.defineProperty(frame, 'clientTop', { value: 2 });

      const page = frame.contentDocument!;
      page.body.innerHTML = '<button></button><input />';
      button = page.querySelector('button')!;
      button.getBoundingClientRect = () => new DOMRect(10, 20, 100, 40);
      page.querySelector('input')!.getBoundingClientRect = () => new DOMRect(10, 80, 100, 40);
      // Every window has its own classes.
      expect(button).not.toBeInstanceOf(Element);
    });

    it('goes to the place that an element has in this window', async () => {
      await cursor.hover(inFrame('button')).finished;

      expect([cursor.cursor.x, cursor.cursor.y]).toEqual([262, 142]);
      expect(button.classList.contains('actor-hover')).toBe(true);
    });

    it('clicks it with events in the coordinates of the frame', async () => {
      const events: Array<[string, number, number]> = [];
      for (const type of ['mousemove', 'mousedown', 'click']) {
        button.addEventListener(type, (event) => {
          const { clientX, clientY } = event as MouseEvent;
          events.push([event.type, clientX, clientY]);
        });
      }

      await cursor.click(inFrame('button')).finished;

      expect(events).toEqual([
        ['mousemove', 60, 40],
        ['mousedown', 60, 40],
        ['click', 60, 40],
      ]);
    });

    it('sends events of the window that the element belongs to', async () => {
      const view = frame.contentWindow as Window & typeof globalThis;
      const seen: Event[] = [];
      button.addEventListener('click', (event) => seen.push(event));

      await cursor.click(inFrame('button')).finished;

      expect(seen[0]).toBeInstanceOf(view.MouseEvent);
    });

    it('types into its fields', async () => {
      await cursor.type(inFrame('input'), 'ab', { delay: 1 }).finished;

      expect(inFrame('input')()).toMatchObject({ value: 'ab' });
      expect(frame.contentDocument!.activeElement).toBe(inFrame('input')());
    });

    it('hears a press on it', async () => {
      let isDone = false;
      void cursor.waitForPress(inFrame('button')).finished.then(() => (isDone = true));
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(isDone).toBe(false);

      button.click();

      await vi.waitFor(() => expect(isDone).toBe(true));
    });

    it('stays on it when the frame moves', async () => {
      await cursor.hover(inFrame('button')).finished;
      frame.getBoundingClientRect = () => new DOMRect(200, 160, 400, 300);

      await vi.waitFor(() => expect(cursor.cursor.y).toBe(202));
    });

    it('is out of view when its frame or this window hides it', () => {
      const place = (y: number) =>
        (button.getBoundingClientRect = () => new DOMRect(10, y, 50, 40));
      Object.defineProperty(frame.contentWindow, 'innerHeight', { value: 300 });
      Object.defineProperty(frame.contentWindow, 'innerWidth', { value: 400 });

      place(20);
      expect(isOutOfView(button)).toBe(false);

      place(400); // Below the end of the frame, but not of this window
      expect(isOutOfView(button)).toBe(true);

      place(20);
      frame.getBoundingClientRect = () => new DOMRect(200, 5000, 400, 300);
      expect(isOutOfView(button)).toBe(true);
    });
  });
});

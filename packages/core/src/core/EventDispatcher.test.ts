import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventDispatcher } from './EventDispatcher.js';

describe('EventDispatcher & Utils', () => {
  let element: HTMLInputElement;

  beforeEach(() => {
    element = document.createElement('input');
    element.type = 'text';
    document.body.appendChild(element);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('triggers custom mouse events', () => {
    let triggered = false;
    element.addEventListener('mousedown', () => {
      triggered = true;
    });

    EventDispatcher.triggerMouseEvent(element, 'mousedown');
    expect(triggered).toBe(true);
  });

  it('sets native value overriding React setters', () => {
    let inputEventTriggered = false;
    let changeEventTriggered = false;

    element.addEventListener('input', () => {
      inputEventTriggered = true;
    });
    element.addEventListener('change', () => {
      changeEventTriggered = true;
    });

    EventDispatcher.triggerInputEvent(element, 'Hello World');

    expect(element.value).toBe('Hello World');
    expect(inputEventTriggered).toBe(true);
    expect(changeEventTriggered).toBe(true);
  });

  it('sends no change event for a letter, because the text is not complete', () => {
    const changed = vi.fn();
    element.addEventListener('change', changed);

    EventDispatcher.triggerInputEvent(element, 'H', 'H');

    expect(element.value).toBe('H');
    expect(changed).not.toHaveBeenCalled();
  });

  it('adds and removes mimic hover class', () => {
    EventDispatcher.toggleMimicHover(element, true);
    expect(element.classList.contains('actor-hover')).toBe(true);

    EventDispatcher.toggleMimicHover(element, false);
    expect(element.classList.contains('actor-hover')).toBe(false);
  });

  it('triggers a sequence of events on click', () => {
    const eventLog: string[] = [];
    const logEvent = (e: Event) => eventLog.push(e.type);

    const types = ['mouseenter', 'mouseover', 'mousedown', 'mouseup', 'click'];
    types.forEach((t) => element.addEventListener(t, logEvent));

    EventDispatcher.click(element);

    expect(eventLog).toEqual(expect.arrayContaining(types));

    // Fallback focus check
    expect(document.activeElement).toBe(element);
  });

  describe('press', () => {
    let button: HTMLButtonElement;
    let log: string[];

    beforeEach(() => {
      button = document.createElement('button');
      document.body.appendChild(button);
      log = [];
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
        button.addEventListener(type, (event) => log.push(event.type));
      }
    });

    it('describes a primary mouse press', () => {
      const down: PointerEvent[] = [];
      const clicks: MouseEvent[] = [];
      button.addEventListener('pointerdown', (event) => down.push(event));
      button.addEventListener('click', (event) => clicks.push(event));

      EventDispatcher.click(button);

      expect(down[0]).toMatchObject({
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: 1,
        pressure: 0.5,
        ctrlKey: false,
        bubbles: true,
        composed: true,
      });
      expect(clicks[0]).toMatchObject({ detail: 1, button: 0, buttons: 0 });
    });

    it('skips mouse events and focus when the page cancels pointerdown, but still clicks', () => {
      element.focus();
      button.addEventListener('pointerdown', (event) => event.preventDefault());

      EventDispatcher.click(button);

      expect(log).toEqual(['pointerdown', 'pointerup', 'click']);
      expect(document.activeElement).toBe(element);
    });

    it('does not move focus when the page cancels mousedown', () => {
      element.focus();
      button.addEventListener('mousedown', (event) => event.preventDefault());

      EventDispatcher.click(button);

      expect(log).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
      expect(document.activeElement).toBe(element);
    });

    it('does not click a disabled control', () => {
      button.disabled = true;

      EventDispatcher.click(button);

      expect(log).toEqual(['pointerdown', 'pointerup']);
    });

    it('focuses the closest focusable ancestor', () => {
      const icon = document.createElement('span');
      button.appendChild(icon);

      EventDispatcher.click(icon);

      expect(document.activeElement).toBe(button);
    });

    it('takes focus away from a field when nothing under the pointer can have it', () => {
      const blank = document.createElement('div');
      document.body.appendChild(blank);
      element.focus();

      EventDispatcher.click(blank);

      expect(document.activeElement).toBe(document.body);
    });

    it.each([
      ['<button></button>', false],
      ['<a href="#x"></a>', false],
      ['<div tabindex="0"></div>', false],
      ['<input type="checkbox">', false],
      ['<input type="range">', false],
      ['<input type="submit">', false],
      ['<input>', undefined],
      ['<input type="email">', undefined],
      ['<input type="date">', undefined],
      ['<textarea></textarea>', undefined],
      ['<select></select>', undefined],
    ])('shows a focus ring on %s only as a mouse would', (html, focusVisible) => {
      document.body.innerHTML = html;
      const pressed = document.body.firstElementChild as HTMLElement;
      const focus = vi.spyOn(pressed, 'focus');

      EventDispatcher.click(pressed);

      expect(focus).toHaveBeenCalledOnce();
      expect(focus.mock.calls[0][0]).toMatchObject({ preventScroll: true });
      expect((focus.mock.calls[0][0] as { focusVisible?: boolean }).focusVisible).toBe(
        focusVisible,
      );
    });

    it('toggles a checkbox once', () => {
      element.type = 'checkbox';

      EventDispatcher.click(element);

      expect(element.checked).toBe(true);
    });

    it('releases on the page when the pressed element disappeared', () => {
      const onPage = vi.fn();
      document.body.addEventListener('pointerup', onPage, { once: true });

      const release = EventDispatcher.press(button);
      button.remove();
      release();

      expect(onPage).toHaveBeenCalledTimes(1);
      expect(log).toEqual(['pointerdown', 'mousedown']);
    });

    it('works where PointerEvent does not exist', () => {
      vi.stubGlobal('PointerEvent', undefined);

      EventDispatcher.click(button);

      vi.unstubAllGlobals();
      expect(log).toEqual(['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
    });
  });
});

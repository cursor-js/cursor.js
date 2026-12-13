import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listenForPress } from './press.js';

describe('listenForPress', () => {
  const onPress = vi.fn();
  let stop: () => void;
  const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;

  const pointer = (type: string, target: Element, init: PointerEventInit = {}) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        ...init,
      }),
    );
  const key = (type: string, target: Element, name: string, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(
      new KeyboardEvent(type, { bubbles: true, cancelable: true, key: name, ...init }),
    );

  beforeEach(() => {
    vi.useFakeTimers();
    onPress.mockReset();
    document.body.innerHTML = `
      <button id="save"><span id="icon"></span></button>
      <div id="field"><input id="input" /></div>
      <div id="elsewhere"></div>
    `;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 100, 80, 40),
    );
    stop = listenForPress('#save', onPress);
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('reports one press for the whole mouse sequence, after the page handled the click', () => {
    const page = vi.fn(() => expect(onPress).not.toHaveBeenCalled());
    $('#save').addEventListener('click', page);

    pointer('pointerdown', $('#icon'));
    pointer('pointerup', $('#icon'));
    $('#icon').click();
    vi.advanceTimersByTime(1000);

    expect(page).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress.mock.calls[0][1]).toBe($('#save'));
  });

  it('reports a press when the control swallows the click, as menus do', () => {
    $('#save').addEventListener('pointerdown', (event) => event.preventDefault());

    pointer('pointerdown', $('#save'));
    pointer('pointerup', document.documentElement, { clientX: 500, clientY: 500 });
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports a press when something covers the control before the release', () => {
    pointer('pointerdown', $('#save'));
    pointer('pointerup', $('#elsewhere'), { clientX: 120, clientY: 120 });
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('waits for the release', () => {
    pointer('pointerdown', $('#save'));
    vi.advanceTimersByTime(5000);

    expect(onPress).not.toHaveBeenCalled();
  });

  it.each([
    [
      'dragged off the control',
      () => {
        pointer('pointerdown', $('#save'));
        pointer('pointerup', $('#elsewhere'), { clientX: 500, clientY: 500 });
      },
    ],
    [
      'a touch that became a scroll',
      () => {
        pointer('pointerdown', $('#save'));
        pointer('pointercancel', $('#save'));
        pointer('pointerup', $('#save'));
      },
    ],
    [
      'another mouse button',
      () => {
        pointer('pointerdown', $('#save'), { button: 2 });
        pointer('pointerup', $('#save'), { button: 2 });
      },
    ],
    [
      'a press next to the control',
      () => {
        pointer('pointerdown', $('#elsewhere'));
        pointer('pointerup', $('#elsewhere'));
        $('#elsewhere').click();
      },
    ],
    [
      'a disabled control',
      () => {
        $('#save').setAttribute('aria-disabled', 'true');
        pointer('pointerdown', $('#save'));
        pointer('pointerup', $('#save'));
        $('#save').click();
      },
    ],
  ])('ignores %s', (_name, act) => {
    act();
    vi.advanceTimersByTime(1000);

    expect(onPress).not.toHaveBeenCalled();
  });

  it.each(['Enter', ' '])('reports the %j key when the control swallows the click', (name) => {
    key('keydown', $('#save'), name);
    key('keydown', $('#save'), name, { repeat: true });
    key('keyup', $('#elsewhere'), name); // The menu that opened has the focus now
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes Enter on a switch for a press only when it clicks', () => {
    $('#save').setAttribute('role', 'switch');

    key('keydown', $('#save'), 'Enter');
    key('keyup', $('#save'), 'Enter');
    vi.advanceTimersByTime(1000);
    expect(onPress).not.toHaveBeenCalled();

    key('keydown', $('#save'), 'Enter');
    $('#save').click();
    key('keyup', $('#save'), 'Enter');
    vi.advanceTimersByTime(1000);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not take typing in a field for a press', () => {
    stop();
    stop = listenForPress('#field', onPress);

    key('keydown', $('#input'), ' ');
    key('keyup', $('#input'), ' ');
    vi.advanceTimersByTime(1000);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('reports a click without a pointer, such as from assistive technology', () => {
    $('#save').click();
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('works when the page stops the events and when the control appears later', () => {
    stop();
    stop = listenForPress('#late', onPress);
    document.body.insertAdjacentHTML('beforeend', '<button id="late"></button>');
    for (const type of ['pointerdown', 'pointerup', 'click']) {
      $('#late').addEventListener(type, (event) => event.stopPropagation());
    }

    pointer('pointerdown', $('#late'));
    pointer('pointerup', $('#late'));
    $('#late').click();
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports nothing after it stopped', () => {
    pointer('pointerdown', $('#save'));
    pointer('pointerup', $('#save'));
    stop();
    vi.advanceTimersByTime(1000);
    $('#save').click();
    vi.advanceTimersByTime(1000);

    expect(onPress).not.toHaveBeenCalled();
  });
});

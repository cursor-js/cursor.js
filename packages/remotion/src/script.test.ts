import { describe, expect, it } from 'vitest';
import { cursorScript } from './script.js';

describe('cursorScript', () => {
  it('adds up the time of its steps', () => {
    const script = cursorScript().wait(500).hover('#a', { duration: 800 }).wait(200);

    expect(script.durationMs).toBe(1500);
    expect(script.durationInFrames(30)).toBe(45);
    expect(cursorScript().wait(1001).durationInFrames(30)).toBe(31); // A started frame counts
  });

  it('needs at least one frame, as Remotion does', () => {
    expect(cursorScript().durationInFrames(30)).toBe(1);
  });

  it('does not change when steps are added to it', () => {
    const intro = cursorScript().wait(500);
    const withClick = intro.click('#a');

    expect(intro.durationMs).toBe(500);
    expect(withClick.durationMs).toBeGreaterThan(500);
  });

  it('moves from place to place', () => {
    const script = cursorScript({ from: { x: 10, y: 20 } })
      .wait(100)
      .hover('#a', { duration: 400 })
      .wait(100)
      .move({ x: 5, y: 5 }, { duration: 200 });

    expect(script.places.map(({ target }) => target)).toEqual([
      { x: 10, y: 20 },
      '#a',
      { x: 5, y: 5 },
    ]);
    // Where a target is counts at the moment the cursor arrives.
    expect(script.places.map(({ arrivesAt }) => arrivesAt)).toEqual([0, 500, 800]);

    expect(script.at(50)).toMatchObject({ from: 0, to: 0, progress: 1 });
    expect(script.at(300)).toMatchObject({ from: 0, to: 1, progress: 0.5 });
    expect(script.at(550)).toMatchObject({ from: 1, to: 1, progress: 1 });
    expect(script.at(700)).toMatchObject({ from: 1, to: 2, progress: 0.5 });
    expect(script.at(5000)).toMatchObject({ from: 2, to: 2, progress: 1 });
  });

  it('stays when the next step has the same target', () => {
    const script = cursorScript().hover('#a').click('#a').type('#a', 'x');

    expect(script.places).toHaveLength(2);
  });

  it('presses and releases', () => {
    const script = cursorScript().click('#a', { duration: 1000 });
    const [press] = script.presses;

    expect(press.downAt).toBeGreaterThan(1000);
    expect(press.upAt).toBeGreaterThan(press.downAt);

    expect(script.at(press.downAt - 1).pressed).toBe(false);
    expect(script.at(press.downAt).pressed).toBe(true);
    expect(script.at(press.upAt).pressed).toBe(false);
  });

  it('tells which target the cursor is on', () => {
    const script = cursorScript().hover('#a', { duration: 400 }).wait(100).hover('#b');

    expect(script.at(399).over).toBeNull();
    expect(script.at(400).over).toBe('#a');
    expect(script.at(501).over).toBeNull(); // On its way to #b
  });

  it('types one character after the other', () => {
    const script = cursorScript().type('#a', 'Hey', { delay: 100 });
    const { downAt } = script.presses[0];

    expect(script.typedAt('#a', downAt)).toBe('');
    const seen = new Set<string>();
    for (let ms = 0; ms <= script.durationMs; ms += 5) seen.add(script.typedAt('#a', ms));
    expect([...seen]).toEqual(['', 'H', 'He', 'Hey']);
    expect(script.typedAt('#b', script.durationMs)).toBe('');
  });

  it('types whole characters, not halves of an emoji', () => {
    const script = cursorScript().type('#a', '👋🏽 é');
    const seen = new Set<string>();
    for (let ms = 0; ms <= script.durationMs; ms += 5) seen.add(script.typedAt('#a', ms));

    expect([...seen]).toEqual(['', '👋🏽', '👋🏽 ', '👋🏽 é']);
  });

  it('goes on typing where it stopped', () => {
    const script = cursorScript().type('#a', 'one').type('#b', 'x').type('#a', ' two');

    expect(script.typedAt('#a', script.durationMs)).toBe('one two');
  });

  it('gives the same timing every time, and another one for another seed', () => {
    const build = (seed?: string) => cursorScript({ seed }).type('#a', 'Hello there').durationMs;

    expect(build()).toBe(build());
    expect(build('one')).not.toBe(build('two'));
  });

  it('says a line for as long as it takes to read', () => {
    const script = cursorScript().say('Hi').say('Done', { duration: 2000 });

    expect(script.at(0).saying).toMatchObject({ text: 'Hi', startsAt: 0, endsAt: 1000 });
    expect(script.at(1000).saying).toMatchObject({ text: 'Done' });
    expect(script.at(3000).saying).toBeNull();
    expect(cursorScript().say('x'.repeat(100)).durationMs).toBe(5000);
  });

  it('moves faster with a higher speed', () => {
    const slow = cursorScript({ speed: 0.5 }).hover('#a');
    const fast = cursorScript({ speed: 1 }).hover('#a');

    expect(slow.durationMs).toBe(fast.durationMs * 2);
  });

  it('rejects times that make no sense', () => {
    expect(() => cursorScript().wait(-1)).toThrow(/wait/);
    expect(() => cursorScript().hover('#a', { duration: Number.NaN })).toThrow(/duration/);
    expect(() => cursorScript({ speed: 0 })).toThrow(/speed/);
  });
});

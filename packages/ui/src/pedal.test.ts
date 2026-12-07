import { describe, expect, it } from 'vitest';
import { pedalSpans } from './pedal';

describe('pedalSpans', () => {
  const legato = [{ step: 0, mark: 'down' }, { step: 2, mark: 'change' }, { step: 4, mark: 'change' }] as const;
  it('runs from Ped. to each change, notch to notch, and is held to the end after the last', () => {
    expect(pedalSpans([...legato], 0, 6, 6)).toEqual([
      { from: 0, start: 'ped', to: 2, stop: 'notch' },
      { from: 2, start: 'notch', to: 4, stop: 'notch' },
      { from: 4, start: 'notch', to: 'end', stop: 'end' },
    ]);
  });
  it('stops at a tick where the pedal is let up, and starts again at the next Ped.', () => {
    expect(pedalSpans([{ step: 1, mark: 'down' }, { step: 3, mark: 'up' }, { step: 4, mark: 'down' }, { step: 5, mark: 'up' }], 0, 8, 8)).toEqual([
      { from: 1, start: 'ped', to: 3, stop: 'up' },
      { from: 4, start: 'ped', to: 5, stop: 'up' },
    ]);
  });
  it('is open at the page edges where it runs over a page turn, and leaves out what is not on the page', () => {
    // Steps 0 to 3 on the first page, 4 to 7 on the second.
    const marks = [{ step: 1, mark: 'down' }, { step: 5, mark: 'change' }] as const;
    expect(pedalSpans([...marks], 0, 4, 8)).toEqual([{ from: 1, start: 'ped', to: null, stop: null }]);
    expect(pedalSpans([...marks], 4, 4, 8)).toEqual([
      { from: null, start: null, to: 5, stop: 'notch' },
      { from: 5, start: 'notch', to: 'end', stop: 'end' },
    ]);
    // A change on a page's first step ends the stretch from the page before there.
    expect(pedalSpans([{ step: 0, mark: 'down' }, { step: 4, mark: 'up' }], 4, 4, 8)).toEqual([{ from: null, start: null, to: 4, stop: 'up' }]);
    expect(pedalSpans([{ step: 0, mark: 'down' }, { step: 2, mark: 'up' }], 4, 4, 8)).toEqual([]);
  });
  it('starts the line with Ped. at a change while the pedal is up', () => {
    expect(pedalSpans([{ step: 0, mark: 'change' }], 0, 2, 2)).toEqual([{ from: 0, start: 'ped', to: 'end', stop: 'end' }]);
  });
});

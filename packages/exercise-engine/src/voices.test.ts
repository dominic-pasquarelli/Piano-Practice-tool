import { describe, expect, it } from 'vitest';
import { spellMidi } from '@ppt/theory';
import type { ExpectedNote, Step } from './types';
import { stepsFromVoices } from './voices';

const note = (midi: number, hand: 'R' | 'L'): ExpectedNote =>
  ({ midi, hand, finger: 1, spelling: spellMidi(midi) });
const step = (midi: number, hand: 'R' | 'L', label: string): Step => ({ expect: [note(midi, hand)], dur: 1, label });

describe('stepsFromVoices', () => {
  it('makes one voice into steps lasting until the next note, a rest after a note written as its shorter length', () => {
    const tune = [{ at: 0, beats: 1, step: step(60, 'R', 'C') }, { at: 2, beats: 2, step: step(62, 'R', 'D') }];   // C, rest, D
    expect(stepsFromVoices([tune], 4)).toEqual([
      { expect: [{ ...note(60, 'R'), beats: 1 }], dur: 2, label: 'C' },
      { expect: [note(62, 'R')], dur: 2, label: 'D' },
    ]);
  });

  it('starts a step wherever either hand starts a note, holding the other hand\'s note through it', () => {
    const right = [{ at: 0, beats: 2, step: step(64, 'R', 'E') }, { at: 2, beats: 2, step: step(62, 'R', 'D') }];
    const left = [0, 1, 2, 3].map((at) => ({ at, beats: 1, step: step([48, 52, 55, 52][at], 'L', 'x') }));
    const steps = stepsFromVoices([right, left], 4);
    expect(steps.map((s) => [s.dur, s.label, s.expect.map((n) => [n.midi, n.beats])])).toEqual([
      [1, 'E', [[64, 2], [48, undefined]]],
      [1, 'x', [[52, undefined]]],
      [1, 'D', [[62, 2], [55, undefined]]],
      [1, 'x', [[52, undefined]]],
    ]);
  });
});

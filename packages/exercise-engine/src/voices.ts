import type { ExpectedNote, Step } from './types';

const EPS = 1e-6;

/**
 * A note (or chord) in one voice, such as one hand's line of a piece: when it starts and how long it is written, in
 * beats from the start. `step` gives its notes and the text for the step it starts (label, detail, roman).
 */
export interface VoiceNote {
  at: number;
  beats: number;
  step: Step;
}

/**
 * Steps from voices that move independently: a step wherever any voice starts a note, holding every note that starts
 * there and lasting until the next one starts (the last until `total`). A note whose written length differs from its
 * step's carries it as `beats`: held past the step while another voice moves, or cut short by a rest.
 * The step's text comes from the first voice with a note there. Pure; times are in beats.
 */
export function stepsFromVoices(voices: VoiceNote[][], total: number): Step[] {
  // Onsets a hair apart (thirds of a beat added up) are one: notes struck together are one step.
  const onsets = voices.flat().map((n) => n.at).sort((a, b) => a - b).filter((t, k, all) => k === 0 || t - all[k - 1] > EPS);
  return onsets.map((at, k): Step => {
    const dur = (onsets[k + 1] ?? total) - at;
    const starting = voices.flatMap((v) => v.filter((n) => Math.abs(n.at - at) <= EPS));
    const expect = starting.flatMap((n) => n.step.expect.map((e): ExpectedNote => {
      const { beats: _, ...note } = e;
      return Math.abs(n.beats - dur) <= EPS ? note : { ...note, beats: n.beats };
    }));
    const { label, detail, roman } = starting[0].step;
    const spare = [...new Set(starting.flatMap((n) => n.step.spare ?? []))];
    return { expect, dur, label, ...(detail ? { detail } : {}), ...(roman ? { roman } : {}), ...(spare.length ? { spare } : {}) };
  });
}

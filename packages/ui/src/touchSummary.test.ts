import { describe, expect, it } from 'vitest';
import type { Expression, TouchReport } from '@ppt/exercise-engine';
import { marksKey, touchLines } from './TouchSummary';

const none = { right: 0, of: 0, missed: [] };
const report = (r: Partial<TouchReport>): TouchReport => ({
  notes: 10, withVelocity: 10, dynamics: [], hairpins: none, accents: none, staccato: none, legato: none, ...r,
});

describe('touchLines', () => {
  it('says how the marks were played, and which steps to look at again (counted from 1)', () => {
    expect(touchLines(report({
      dynamics: [{ step: 4, from: 'f', to: 'p', before: 0.8, after: 0.4, ok: true }],
      staccato: { right: 3, of: 3, missed: [] },
      legato: { right: 4, of: 6, missed: [6, 8] },
    }))).toEqual([
      { text: 'Forte to piano: softer, as marked (key speed 102 to 51 of 127).', ok: true },
      { text: 'Staccato: 3 of 3 short.', ok: true },
      { text: 'Legato: 4 of 6 joined. Under a slur, hold each key until the next one is down. Not joined after: steps 7 and 9.', ok: false },
    ]);
    expect(touchLines(report({
      dynamics: [{ step: 7, from: 'mp', to: 'f', before: 0.5, after: 0.48, ok: false }],
      staccato: { right: 1, of: 2, missed: [4] },
    }))).toEqual([
      { text: 'Mezzo piano to forte at step 8: play it clearly louder (key speed 64 to 61 of 127).', ok: false },
      { text: 'Staccato: 1 of 2 short. Let go of a dotted note at once. Not short: step 5.', ok: false },
    ]);
  });

  it('says how crescendos, diminuendos and accents were played', () => {
    expect(touchLines(report({ hairpins: { right: 1, of: 1, missed: [] }, accents: { right: 1, of: 2, missed: [9] } }))).toEqual([
      { text: 'Crescendo and diminuendo: 1 of 1 heard.', ok: true },
      { text: 'Accents: 1 of 2 stood out. Play a note marked > harder than the notes either side of it. Not heard: step 10.', ok: false },
    ]);
    expect(touchLines(report({ hairpins: { right: 0, of: 1, missed: [5] } }))[0].text).toBe(
      'Crescendo and diminuendo: 0 of 1 heard. Under a wedge, grow louder as it opens and softer as it closes. Not heard from: step 6.',
    );
  });

  it('says when loud and soft, or touch at all, cannot be judged', () => {
    expect(touchLines(report({ withVelocity: 0 }))[0].text).toMatch(/judged from a MIDI keyboard/);
    expect(touchLines(report({ notes: 0, withVelocity: 0 }))).toHaveLength(1);
    expect(touchLines(report({ notes: 0, withVelocity: 0 }))[0].text).toMatch(/mouse/);
    expect(touchLines(report({}))).toEqual([]);                    // velocities, but one dynamic: nothing to say
  });

  it('says how the pedal was followed, or that no pedal was heard', () => {
    expect(touchLines(report({ pedal: { right: 3, of: 4, missed: [2], heard: true } }))).toEqual([{
      text: 'Pedal: 3 of 4 in time. Follow the line under the staff: down at Ped., up and straight down again at each notch, as its note sounds. Not in time at: step 3.',
      ok: false,
    }]);
    expect(touchLines(report({ pedal: { right: 4, of: 4, missed: [], heard: true } }))).toEqual([{ text: 'Pedal: 4 of 4 in time.', ok: true }]);
    expect(touchLines(report({ pedal: { right: 0, of: 4, missed: [0, 1, 2, 3], heard: false } }))[0].text).toMatch(/^No sustain pedal was heard/);
  });
});

describe('marksKey', () => {
  const basic: Expression = { dynamics: [{ step: 0, mark: 'f' }, { step: 6, mark: 'p' }], slurs: [{ hand: 'R', from: 0, to: 3 }], staccato: [{ hand: 'R', step: 6 }], hairpins: [], accents: [] };
  it('says what each mark in the exercise means, and only those, dynamics soft to loud', () => {
    expect(marksKey(basic)).toBe('p soft, f loud · a dot over or under a note: short (staccato) · a curved line over or under notes: smooth, each key held until the next (legato)');
    expect(marksKey({
      ...basic, dynamics: [{ step: 0, mark: 'mf' }, { step: 6, mark: 'mp' }], staccato: [],
      hairpins: [{ hand: 'R', from: 3, to: 5, kind: 'dim' }], accents: [{ hand: 'R', step: 2 }],
    })).toBe('mp fairly soft, mf fairly loud · a wedge closing: softer little by little (diminuendo) · > over or under a note: play it harder (accent) · a curved line over or under notes: smooth, each key held until the next (legato)');
    expect(marksKey({ ...basic, hairpins: [{ hand: 'R', from: 3, to: 5, kind: 'cresc' }] })).toMatch(/a wedge opening: louder little by little \(crescendo\)/);
    const none: Expression = { dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [] };
    expect(marksKey({ ...none, pedal: [{ step: 0, mark: 'down' }, { step: 3, mark: 'up' }] })).toBe('Ped. and the line after it: hold the sustain pedal down');
    expect(marksKey({ ...none, pedal: [{ step: 0, mark: 'down' }, { step: 3, mark: 'change' }] })).toMatch(/a notch in the line: let the pedal up as the note sounds and press it straight down again$/);
  });
});

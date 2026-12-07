import { describe, expect, it } from 'vitest';
import type { TouchReport } from '@ppt/exercise-engine';
import { touchLines } from './TouchSummary';

const none = { right: 0, of: 0, missed: [] };
const report = (r: Partial<TouchReport>): TouchReport => ({ notes: 10, withVelocity: 10, dynamics: null, staccato: none, legato: none, ...r });

describe('touchLines', () => {
  it('says how the marks were played, and which steps to look at again (counted from 1)', () => {
    expect(touchLines(report({
      dynamics: { loud: 0.8, soft: 0.4, ok: true },
      staccato: { right: 3, of: 3, missed: [] },
      legato: { right: 4, of: 6, missed: [6, 8] },
    }))).toEqual([
      { text: 'Forte and piano: the forte part clearly louder (key speed 102 against 51 of 127).', ok: true },
      { text: 'Staccato: 3 of 3 short.', ok: true },
      { text: 'Legato: 4 of 6 joined. Under a slur, hold each key until the next one is down. Not joined after: steps 7 and 9.', ok: false },
    ]);
    expect(touchLines(report({ dynamics: { loud: 0.5, soft: 0.48, ok: false }, staccato: { right: 1, of: 2, missed: [4] } }))).toEqual([
      { text: 'Forte and piano: play the forte part louder and the piano part softer (key speed 64 against 61 of 127).', ok: false },
      { text: 'Staccato: 1 of 2 short. Let go of a dotted note at once. Not short: step 5.', ok: false },
    ]);
  });

  it('says when loud and soft, or touch at all, cannot be judged', () => {
    expect(touchLines(report({ withVelocity: 0 }))[0].text).toMatch(/judged from a MIDI keyboard/);
    expect(touchLines(report({ notes: 0, withVelocity: 0 }))).toHaveLength(1);
    expect(touchLines(report({ notes: 0, withVelocity: 0 }))[0].text).toMatch(/mouse/);
    expect(touchLines(report({}))).toEqual([]);                    // velocities, but one dynamic: nothing to say
  });
});

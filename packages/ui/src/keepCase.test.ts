import { describe, expect, it } from 'vitest';
import { caseRuns } from './keepCase';

describe('caseRuns', () => {
  it('puts lowercase chord numerals in runs of their own, and leaves capitals and words alone', () => {
    expect(caseRuns('name them from i, iv and V, heard twice')).toEqual([
      { text: 'name them from ', keep: false }, { text: 'i', keep: true }, { text: ', ', keep: false },
      { text: 'iv', keep: true }, { text: ' and V, heard twice', keep: false },
    ]);
    expect(caseRuns('name them from I, IV and V')).toEqual([{ text: 'name them from I, IV and V', keep: false }]);
    // Letters inside words are not numerals: "five", "divide", "via".
    expect(caseRuns('five divide via vivid').every((r) => !r.keep)).toBe(true);
  });

  it('keeps chord marks with the numeral, and handles a numeral at either end', () => {
    expect(caseRuns('iiø7 – V7 – im6').filter((r) => r.keep).map((r) => r.text)).toEqual(['iiø7', 'im6']);
    expect(caseRuns('vii°').map((r) => r.text)).toEqual(['vii°']);
    expect(caseRuns('')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { echoScore } from './index';

describe('echoScore', () => {
  it('accepts the call played back in any octave', () => {
    expect(echoScore([60, 62, 64], [72, 74, 76])).toEqual({ matched: 3, total: 3, exact: true });
  });
  it('costs one note for one wrong or extra note', () => {
    expect(echoScore([60, 62, 64, 67], [60, 63, 64, 67])).toEqual({ matched: 3, total: 4, exact: false });
    expect(echoScore([60, 62, 64], [60, 61, 62, 64])).toEqual({ matched: 3, total: 3, exact: false });
  });
  it('needs the notes in order', () => {
    expect(echoScore([60, 62, 64], [64, 62, 60]).matched).toBe(1);
    expect(echoScore([60, 62], []).matched).toBe(0);
  });
});

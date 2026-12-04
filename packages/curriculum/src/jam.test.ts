import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import { JAMS, JAM_SCALES, expandJam } from './index';

const jam = (id: string) => JAMS.find((j) => j.id === id)!;

describe('expandJam', () => {
  it('builds I – V – vi – IV in C with pentatonic tones', () => {
    const j = expandJam(jam('jam.1564'), 'C', 'majorPentatonic');
    expect(j.chords.map((c) => c.symbol)).toEqual(['C', 'G', 'Am', 'F']);
    expect(j.chords[1].tones).toEqual([7, 11, 2]);
    expect(j.scaleTones).toEqual([0, 2, 4, 7, 9]);
    expect(j.title).toBe('I – V – vi – IV in C major');
  });
  it('puts a bass root under a voice-led triad', () => {
    const j = expandJam(jam('jam.1564'), 'C', 'major');
    expect(j.chords.map((c) => c.backing)).toEqual([[36, 48, 52, 55], [43, 50, 55, 59], [45, 48, 52, 57], [41, 48, 53, 57]]);
  });
  it('every jam works in every key and scale, within a 49-key range', () => {
    for (const t of JAMS) for (const key of MAJOR_KEYS) for (const scale of JAM_SCALES) {
      const j = expandJam(t, key, scale);
      for (const c of j.chords) {
        expect(c.tones.every((pc) => j.scaleTones.includes(pc) || scale !== 'major')).toBe(true);
        const [bass, ...triad] = c.backing;
        expect(bass).toBeGreaterThanOrEqual(36);
        expect(bass).toBeLessThan(48);
        for (const m of triad) { expect(m).toBeGreaterThanOrEqual(48); expect(m).toBeLessThan(60); }
      }
    }
  });
});

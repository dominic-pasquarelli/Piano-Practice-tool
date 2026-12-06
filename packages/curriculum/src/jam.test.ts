import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import { JAMS, PHRASE_RANGE, chordScaleTones, expandJam, jamScales, makePhrase } from './index';

const jam = (id: string) => JAMS.find((j) => j.id === id)!;

describe('chordScaleTones', () => {
  const sorted = (xs: number[]): number[] => [...xs].sort((a, b) => a - b);
  it('swaps in the raised seventh while the major V of a minor key plays', () => {
    const j = expandJam(jam('jam.m.1451'), 'C', 'minorPentatonic');            // C minor: G major is V
    expect(sorted(j.scaleTones)).toEqual([0, 3, 5, 7, 10]);                     // C E♭ F G B♭
    expect(sorted(chordScaleTones(j, 2))).toEqual([0, 3, 5, 7, 11]);            // B replaces B♭
    expect(sorted(chordScaleTones(j, 1))).toEqual([0, 3, 5, 7, 10]);            // over iv nothing changes
    const blues = expandJam(jam('jam.m.1451'), 'A', 'blues');                   // A minor: E major is V
    expect(chordScaleTones(blues, 2)).toContain(8);                             // G♯
    expect(chordScaleTones(blues, 2)).not.toContain(7);                         // not G
  });
  it('leaves scales that already hold every chord tone alone', () => {
    const j = expandJam(jam('jam.m.1451'), 'C', 'harmonicMinor');
    expect(chordScaleTones(j, 2)).toEqual(j.scaleTones);
    const major = expandJam(jam('jam.1564'), 'C', 'majorPentatonic');
    major.chords.forEach((_, i) => expect(chordScaleTones(major, i)).toEqual(major.scaleTones));
  });
  it('gives call phrases the raised seventh over V', () => {
    const j = expandJam(jam('jam.m.1451'), 'C', 'minorPentatonic');
    for (let seed = 0; seed < 40; seed++) for (const n of makePhrase(j, 2, seed)) expect(n.midi % 12).not.toBe(10);
  });
});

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
    for (const t of JAMS) for (const key of MAJOR_KEYS) for (const scale of jamScales(t)) {
      const j = expandJam(t, key, scale);
      for (const c of j.chords) {
        expect(c.tones.every((pc) => j.scaleTones.includes(pc)) || !['major', 'minor'].includes(scale)).toBe(true);
        const [bass, ...triad] = c.backing;
        expect(bass).toBeGreaterThanOrEqual(36);
        expect(bass).toBeLessThan(48);
        for (const m of triad) { expect(m).toBeGreaterThanOrEqual(48); expect(m).toBeLessThan(60); }
      }
    }
  });
});

describe('minor jams', () => {
  it('plays in the parallel minor, with the major dominant where the numeral asks for it', () => {
    const j = expandJam(jam('jam.m.1451'), 'A', 'harmonicMinor');
    expect(j.title).toBe('i – iv – V – i in A minor');
    expect(j.chords.map((c) => c.symbol)).toEqual(['Am', 'Dm', 'E', 'Am']);
    expect(j.scaleTones).toEqual([9, 11, 0, 2, 4, 5, 8]);
    expect(expandJam(jam('jam.m.1673'), 'Db', 'minorPentatonic').title).toBe('i – VI – III – VII in C♯ minor');
    expect(expandJam(jam('jam.m.1673'), 'C', 'minor').chords.map((c) => c.symbol)).toEqual(['Cm', 'A♭', 'E♭', 'B♭']);
  });
  it('offers minor scales for minor jams and major ones for major jams', () => {
    expect(jamScales(jam('jam.m.1673'))).toEqual(['minorPentatonic', 'blues', 'minor']);
    expect(jamScales(jam('jam.m.1451'))[0]).toBe('harmonicMinor');
    expect(jamScales(jam('jam.1564'))).toEqual(['majorPentatonic', 'major']);
  });
});

describe('makePhrase', () => {
  it('is the same for the same seed, and differs across seeds', () => {
    const j = expandJam(jam('jam.1564'), 'C', 'majorPentatonic');
    expect(makePhrase(j, 0, 7)).toEqual(makePhrase(j, 0, 7));
    const all = new Set(Array.from({ length: 20 }, (_, s) => JSON.stringify(makePhrase(j, 0, s))));
    expect(all.size).toBeGreaterThan(10);
  });
  it('uses the chord\'s scale notes in range, starts and ends on a chord tone, and fits in a bar with a free last beat', () => {
    for (const t of JAMS) for (const key of MAJOR_KEYS) for (const scale of jamScales(t)) {
      const j = expandJam(t, key, scale);
      for (let seed = 0; seed < 8; seed++) for (let c = 0; c < j.chords.length; c++) {
        const p = makePhrase(j, c, seed), tones = j.chords[c].tones, scale = chordScaleTones(j, c);
        expect(p.length).toBeGreaterThanOrEqual(3);
        expect(p.length).toBeLessThanOrEqual(5);
        for (const n of p) {
          expect(scale).toContain(n.midi % 12);
          expect(n.midi).toBeGreaterThanOrEqual(PHRASE_RANGE.lo);
          expect(n.midi).toBeLessThanOrEqual(PHRASE_RANGE.hi);
        }
        const fits = (m: number) => tones.includes(m % 12) || !tones.some((pc) => scale.includes(pc));
        expect(fits(p[0].midi) || !tones.some((pc) => scale.includes(pc))).toBe(true);
        expect(fits(p[p.length - 1].midi)).toBe(true);
        expect(p[p.length - 1].beat + p[p.length - 1].dur).toBeLessThanOrEqual(3.5);
      }
    }
  });
});

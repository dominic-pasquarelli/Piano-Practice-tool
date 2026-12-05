import { describe, expect, it } from 'vitest';
import { keySignature, parseNote, signatureLetters, writtenAccidental } from './index';

describe('keySignature', () => {
  it('counts sharps and flats of the major keys', () => {
    const sig = (k: string) => { const s = keySignature(k); return s.accidental * s.count; };
    expect(['C', 'G', 'D', 'A', 'E', 'B', 'F#'].map(sig)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'].map(sig)).toEqual([-1, -2, -3, -4, -5, -6]);
  });
  it('writes minor scales in the relative major signature', () => {
    expect(keySignature('C#', 'harmonicMinor')).toEqual({ accidental: 1, count: 4 });   // E major
    expect(keySignature('A', 'minorPentatonic')).toEqual({ accidental: 0, count: 0 });
    expect(keySignature('C', 'minor')).toEqual({ accidental: -1, count: 3 });
    expect(keySignature('G', 'majorPentatonic')).toEqual({ accidental: 1, count: 1 });
  });
  it('lists the altered letters in writing order', () => {
    expect(signatureLetters({ accidental: 1, count: 3 })).toEqual([3, 0, 4]);         // F C G
    expect(signatureLetters({ accidental: -1, count: 2 })).toEqual([6, 2]);           // B E
    expect(signatureLetters({ accidental: 0, count: 0 })).toEqual([]);
  });
});

describe('writtenAccidental', () => {
  const d = keySignature('D');                                                        // F♯ C♯
  it('omits what the signature already says', () => {
    expect(writtenAccidental(parseNote('F#'), d)).toBeNull();
    expect(writtenAccidental(parseNote('G'), d)).toBeNull();
  });
  it('writes a natural on an altered letter, and sharps or flats off the signature', () => {
    expect(writtenAccidental(parseNote('C'), d)).toBe(0);
    expect(writtenAccidental(parseNote('Bb'), d)).toBe(-1);
    expect(writtenAccidental(parseNote('B#'), keySignature('C#', 'harmonicMinor'))).toBe(1);
  });
});

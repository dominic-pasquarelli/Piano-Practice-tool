import { describe, expect, it } from 'vitest';
import { CHORD_NAME, CHORD_SUFFIX, INTERVALS, intervalAbove, intervalOf, intervalsText, noteName, parseNote } from './index';

const above = (note: string, semitones: number): string => noteName(intervalAbove(parseNote(note), semitones));

describe('intervals', () => {
  it('names every simple interval once, by size', () => {
    expect(INTERVALS.map((i) => i.semitones)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(intervalOf(3).name).toBe('minor 3rd');
    expect(intervalOf(7).name).toBe('perfect 5th');
    expect(intervalOf(12).name).toBe('octave');
    expect(() => intervalOf(13)).toThrow();
  });
  it('spells the upper note by the interval, not by the nearest name', () => {
    expect(above('C', 4)).toBe('E');
    expect(above('Eb', 4)).toBe('G');
    expect(above('Eb', 3)).toBe('G♭');
    expect(above('A', 9)).toBe('F♯');
    expect(above('F#', 5)).toBe('B');
    expect(above('Db', 1)).toBe('E♭♭');            // a minor 2nd keeps to the next letter
    expect(above('B', 12)).toBe('B');
  });
  it('puts a set of intervals in words, grouped by number', () => {
    expect(intervalsText([4, 3])).toBe('3rds');
    expect(intervalsText([3, 4, 7])).toBe('3rds and 5th');
    expect(intervalsText([3, 4, 5, 7, 12])).toBe('3rds, 4th, 5th and octave');
    expect(intervalsText([1, 2, 3, 4, 5, 7, 8, 9, 12])).toBe('2nds, 3rds, 4th, 5th, 6ths and octave');
    expect(intervalsText([7])).toBe('5th');
  });
});

describe('chord names', () => {
  it('names every chord quality in words', () => {
    expect(Object.keys(CHORD_NAME).sort()).toEqual(Object.keys(CHORD_SUFFIX).sort());
    expect(CHORD_NAME.dom7).toBe('dominant 7th');
    expect(CHORD_NAME.m7b5).toBe('half-diminished 7th');
  });
});

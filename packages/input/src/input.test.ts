import { describe, expect, it } from 'vitest';
import { PointerSource, decodeMidi, isTyping, mergeSources, midiFailure } from './index';

describe('input', () => {
  it('decodes note on, note off and note-on-with-zero-velocity', () => {
    expect(decodeMidi([0x90, 60, 127], 5, 's')).toMatchObject({ kind: 'on', midi: 60, velocity: 1 });
    expect(decodeMidi([0x83, 60, 0], 5, 's')).toMatchObject({ kind: 'off', midi: 60 });
    expect(decodeMidi([0x91, 60, 0], 5, 's')).toMatchObject({ kind: 'off', midi: 60 });
    expect(decodeMidi([0xb0, 1, 64], 5, 's')).toBeNull();
  });
  it('merges sources and unsubscribes', () => {
    const a = new PointerSource(), b = new PointerSource(), seen: number[] = [];
    const off = mergeSources(a, b).subscribe((e) => e.kind === 'on' && seen.push(e.midi));
    a.press(60); b.press(62); off(); a.press(64);
    expect(seen).toEqual([60, 62]);
  });
});

describe('isTyping', () => {
  const at = (tagName: string, type?: string) => ({ target: { tagName, type } as unknown as EventTarget });
  it('leaves letters to text fields but not to sliders and buttons', () => {
    expect(isTyping(at('INPUT', 'text'))).toBe(true);
    expect(isTyping(at('INPUT'))).toBe(true);
    expect(isTyping(at('TEXTAREA'))).toBe(true);
    expect(isTyping(at('INPUT', 'range'))).toBe(false);
    expect(isTyping(at('INPUT', 'checkbox'))).toBe(false);
    expect(isTyping(at('BUTTON'))).toBe(false);
  });
});

describe('midiFailure', () => {
  it('tells a refused permission from MIDI not working at all', () => {
    expect(midiFailure({ name: 'NotAllowedError' })).toEqual({ state: 'denied', error: 'NotAllowedError' });
    expect(midiFailure({ name: 'SecurityError' }).state).toBe('denied');
    expect(midiFailure({ name: 'InvalidStateError' })).toEqual({ state: 'unavailable', error: 'InvalidStateError' });
    expect(midiFailure(null)).toEqual({ state: 'unavailable', error: 'Error' });
  });
});

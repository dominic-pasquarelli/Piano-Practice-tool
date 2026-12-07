import { describe, expect, it } from 'vitest';
import { Sustain } from './sustain';

describe('the sustain pedal', () => {
  it('stops a key at once with the pedal up, and keeps it sounding with the pedal down until the pedal comes up', () => {
    const s = new Sustain();
    s.keyDown(60);
    expect(s.keyUp(60)).toBe(true);
    expect(s.setPedal(true)).toEqual([]);
    s.keyDown(64); s.keyDown(67);
    expect(s.keyUp(64)).toBe(false);
    expect(s.keyUp(67)).toBe(false);
    expect(s.setPedal(false).sort()).toEqual([64, 67]);
    expect(s.setPedal(false)).toEqual([]);
  });
  it('does not stop a key struck again while the pedal kept it: it is held down now', () => {
    const s = new Sustain();
    s.setPedal(true);
    s.keyDown(60); s.keyUp(60); s.keyDown(60);
    expect(s.setPedal(false)).toEqual([]);
    expect(s.keyUp(60)).toBe(true);
  });
  it('forgets what it kept when every note is stopped, the pedal staying down', () => {
    const s = new Sustain();
    s.setPedal(true); s.keyDown(60); s.keyUp(60); s.clear();
    expect(s.down).toBe(true);
    expect(s.setPedal(false)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { PointerSource, decodeMidi, mergeSources } from './index';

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

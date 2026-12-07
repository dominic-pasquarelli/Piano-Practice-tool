import { describe, expect, it } from 'vitest';
import { CURRICULUM, PIECE_DRILLS, TRACKS, drillById, drillRequires, keysOf, prerequisites, trackDrills, trackOf } from './index';

describe('tracks', () => {
  it('puts every drill in exactly one track, and every track has drills', () => {
    for (const d of CURRICULUM) expect(TRACKS.map((t) => t.id), d.id).toContain(trackOf(d));
    for (const t of TRACKS) expect(trackDrills(t.id).length, t.id).toBeGreaterThan(0);
    expect(TRACKS.reduce((n, t) => n + trackDrills(t.id).length, 0)).toBe(CURRICULUM.length);
  });

  it('takes the track from the recipe, a touch drill being in Touch, and leaves pieces out', () => {
    const track = (id: string): string | null => trackOf(drillById(id)!);
    expect(['orient.find', 'five.major', 'scale.up', 'lh.root.1451', 'tones.1564'].map(track)).toEqual(Array(5).fill('technique'));
    expect(['triad.I', 'kinds.triads', 'diatonic', 'prog.1451', 'bass.1451'].map(track)).toEqual(Array(5).fill('theory'));
    expect(['sight.five', 'sight.mtogether'].map(track)).toEqual(['reading', 'reading']);
    expect(['echo.3', 'hear.five', 'hear.int1', 'hear.chords4'].map(track)).toEqual(Array(4).fill('listening'));
    expect(['clap.1', 'clap.2'].map(track)).toEqual(['rhythm', 'rhythm']);
    expect(['touch.legato', 'touch.five.terrace', 'hear.touch1', 'hear.touch3'].map(track)).toEqual(Array(4).fill('touch'));
    expect(trackOf(PIECE_DRILLS[0])).toBeNull();
  });

  it('draws its edges from what unlocking uses: a drill\'s first skill needs the first skills of the drills it requires', () => {
    for (const d of CURRICULUM) {
      const first = prerequisites({ drill: d.id, key: keysOf(d)[0], hand: d.hands[0] });
      expect(first.map((r) => r.drill), d.id).toEqual(drillRequires(d));
    }
    expect(drillRequires(drillById('bass.1451')!)).toEqual(['prog.1451', 'lh.root.1451']);   // across tracks
  });
});

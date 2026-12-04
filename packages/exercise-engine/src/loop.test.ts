import { describe, expect, it } from 'vitest';
import { LoopClock, type LoopEvent } from './index';

const segs = (e: LoopEvent[]) => e.filter((x) => x.type === 'segment').map((x) => x.type === 'segment' && `${x.pass}:${x.index}`);

describe('LoopClock', () => {
  it('counts in, then steps through segments and wraps', () => {
    const c = new LoopClock([4, 2, 2], { bpm: 60, countIn: 2 });   // 1 beat = 1000 ms
    expect(c.tick(0)).toEqual([]);                                    // not started
    c.start(0);
    expect(c.tick(0)).toEqual([{ type: 'beat', beat: -2, accent: false }]);   // a 2-beat count-in is beats 3 and 4
    expect(c.segment).toBe(-1);
    expect(segs(c.tick(2000))).toEqual(['0:0']);
    expect(segs(c.tick(5999))).toEqual([]);
    expect(segs(c.tick(6000))).toEqual(['0:1']);
    expect(segs(c.tick(8000))).toEqual(['0:2']);
    expect(segs(c.tick(10000))).toEqual(['1:0']);                     // round again
    expect(c.pass).toBe(1);
  });
  it('accents the first beat of each bar', () => {
    const c = new LoopClock([4], { bpm: 60, countIn: 4 });
    c.start(0);
    const accents = [0, 1000, 2000, 3000, 4000, 5000].map((t) => c.tick(t).find((e) => e.type === 'beat')).map((e) => e?.type === 'beat' && e.accent);
    expect(accents).toEqual([true, false, false, false, true, false]);
  });
  it('changes tempo without moving the playhead', () => {
    const c = new LoopClock([4, 4], { bpm: 60, countIn: 0 });
    c.start(0);
    c.tick(3000);
    c.setBpm(120, 3000);
    expect(c.playhead).toBe(3);
    c.tick(3500);
    expect(c.playhead).toBe(4);                                       // half a second is now a whole beat
    expect(c.segment).toBe(1);
  });
  it('maps any playhead to a segment', () => {
    const c = new LoopClock([4, 2, 2], { bpm: 60 });
    expect([-1, 0, 3.9, 4, 6, 7.9, 8, 13].map((b) => c.segmentAt(b))).toEqual([-1, 0, 0, 1, 2, 2, 0, 1]);
  });
});

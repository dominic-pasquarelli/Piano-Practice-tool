import { describe, expect, it } from 'vitest';
import { ClockSync } from './clock';

describe('ClockSync', () => {
  it('knows nothing before the first reading, then maps performance time onto the audio clock', () => {
    const s = new ClockSync();
    expect(s.toContext(1000)).toBeNull();
    s.observe(0.5, 2000);                                   // audio clock started 1.5 s after the page
    expect(s.toContext(2000)).toBeCloseTo(0.5);
    expect(s.toContext(2600)).toBeCloseTo(1.1);
  });
  it('smooths out readings that jitter by a few ms', () => {
    const s = new ClockSync();
    s.observe(1, 1000);                                     // offset 0
    for (let i = 1; i <= 400; i++) s.observe(1 + i * 0.025 + (i % 2 ? 0.008 : -0.008), 1000 + i * 25);
    expect(Math.abs(s.toContext(11000)! - 11)).toBeLessThan(0.002);
  });
  it('follows slow drift between the clocks', () => {
    const s = new ClockSync();
    for (let i = 0; i <= 2000; i++) s.observe(i * 0.025 * 1.0001, i * 25);   // audio runs 100 ppm fast
    expect(s.toContext(50000)! - 50 * 1.0001).toBeCloseTo(0, 3);
  });
  it('takes a large jump at once, such as the context resuming after a pause', () => {
    const s = new ClockSync();
    s.observe(1, 1000);
    s.observe(1.5, 3000);                                   // the audio clock stood still for 1.5 s
    expect(s.toContext(3000)).toBeCloseTo(1.5);
  });
  it('ignores readings taken too close together, so the smoothing does not depend on how often it is asked', () => {
    const s = new ClockSync(0.5);
    s.observe(0, 0);
    s.observe(0.1, 50);                                     // a 50 ms jump: nudges halfway
    const once = s.toContext(50);
    s.observe(0.1, 51);
    expect(s.toContext(50)).toBe(once);
  });
});

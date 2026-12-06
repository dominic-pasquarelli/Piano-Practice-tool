/**
 * Maps performance.now() times (what the app's clocks use) onto an AudioContext's clock (what sound is
 * scheduled on). Readings of both clocks taken together give the offset between them. Readings jitter (the
 * audio clock moves in blocks) and the two clocks drift apart slowly, so the offset is smoothed; a large
 * jump, such as the context resuming after a pause, is taken at once. Pure: readings are passed in.
 */
export class ClockSync {
  /** Context seconds minus performance seconds, once known. */
  private offset: number | null = null;
  private lastMs = -Infinity;

  /**
   * @param smoothing how far each reading moves the offset (0 to 1)
   * @param jumpSec a reading this far off replaces the offset instead of nudging it
   * @param everyMs readings closer together than this are ignored, so calling often does not speed up the smoothing
   */
  constructor(private smoothing = 0.02, private jumpSec = 0.15, private everyMs = 10) {}

  /** A reading: the context time that matches a performance time. */
  observe(contextSec: number, perfMs: number): void {
    if (this.offset != null && perfMs - this.lastMs < this.everyMs) return;
    this.lastMs = perfMs;
    const o = contextSec - perfMs / 1000;
    this.offset = this.offset == null || Math.abs(o - this.offset) > this.jumpSec ? o : this.offset + (o - this.offset) * this.smoothing;
  }

  /** The context time (seconds) that matches a performance time (ms), or null before the first reading. */
  toContext(perfMs: number): number | null {
    return this.offset == null ? null : perfMs / 1000 + this.offset;
  }
}

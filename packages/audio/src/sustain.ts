/**
 * The sustain pedal for the player's instrument: while it is down, a key let up keeps sounding until the pedal comes
 * up. Bookkeeping only: it says which keys to stop and when; the instrument makes the sound.
 */
export class Sustain {
  private pedal = false;
  /** Keys let up while the pedal is down, still sounding. */
  private ringing = new Set<number>();

  /** Whether the pedal is down. */
  get down(): boolean { return this.pedal; }

  /** A key went down: it sounds afresh, so the pedal is no longer what keeps it. */
  keyDown(midi: number): void { this.ringing.delete(midi); }

  /** A key came up: true if it stops now, false if the pedal keeps it sounding. */
  keyUp(midi: number): boolean {
    if (!this.pedal) return true;
    this.ringing.add(midi);
    return false;
  }

  /** The pedal went down or up. Returns the keys to stop now: those it kept sounding, when it comes up. */
  setPedal(down: boolean): number[] {
    this.pedal = down;
    if (down) return [];
    const stop = [...this.ringing];
    this.ringing.clear();
    return stop;
  }

  /** Every note was stopped: nothing is kept sounding (the pedal stays where it is). */
  clear(): void { this.ringing.clear(); }
}

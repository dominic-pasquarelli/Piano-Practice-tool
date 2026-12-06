import type { Page } from '@playwright/test';

/** What the page asked the audio clock to start, and when. */
export interface Started { kind: 'click' | 'note'; when: number; now: number }

/**
 * Record every sound the page starts: clicks are square-wave oscillators; notes are samples, or
 * triangle oscillators from the synth. Then reload so the recorder is in place before the app runs.
 */
export async function recordSound(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log: Started[] = [];
    (window as unknown as { started: Started[] }).started = log;
    const osc = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when?: number) {
      if (this.type === 'square' || this.type === 'triangle') log.push({ kind: this.type === 'square' ? 'click' : 'note', when: when ?? this.context.currentTime, now: this.context.currentTime });
      return osc.call(this, when);
    };
    const buf = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when?: number, ...rest: number[]) {
      log.push({ kind: 'note', when: when ?? this.context.currentTime, now: this.context.currentTime });
      return buf.call(this, when, ...rest);
    };
  });
  await page.reload();
}
export const started = (page: Page): Promise<Started[]> => page.evaluate(() => (window as unknown as { started: Started[] }).started);

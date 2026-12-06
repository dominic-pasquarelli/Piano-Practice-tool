import type { Page } from '@playwright/test';

type Message = { data: Uint8Array; timeStamp: number };

/** A stand-in MIDI keyboard: Web MIDI is replaced before the page loads, so messages go through the app's real MIDI path. */
export async function fakeMidi(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const input = { name: 'Test keys', state: 'connected', onmidimessage: null as null | ((m: { data: Uint8Array; timeStamp: number }) => void) };
    (window as unknown as { midiIn: typeof input }).midiIn = input;
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => ({ inputs: new Map([['1', input]]), onstatechange: null }) });
  });
  await page.reload();
}

/** Send one MIDI message from the stand-in keyboard, stamped now or at `at` (ms on the page's clock). */
export const sendMidi = (page: Page, bytes: number[], at?: number): Promise<void> =>
  page.evaluate(([data, t]) => {
    const m: Message = { data: new Uint8Array(data as number[]), timeStamp: (t as number | null) ?? performance.now() };
    (window as unknown as { midiIn: { onmidimessage: (m: Message) => void } }).midiIn.onmidimessage(m);
  }, [bytes, at ?? null] as const);

/** Tap a key at each time given (ms): a note-on and its note-off a little after. */
export async function tapAt(page: Page, times: number[], midi = 60): Promise<void> {
  for (const t of times) {
    await sendMidi(page, [0x90, midi, 100], t);
    await sendMidi(page, [0x80, midi, 0], t + 50);
  }
}

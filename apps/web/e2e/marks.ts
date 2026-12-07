import { type Page, expect } from '@playwright/test';
import { sendMidi } from './midi';

/**
 * Reading a drill's notes and marks from the staff's description for screen readers, and playing them from the
 * stand-in MIDI keyboard as marked: for sight-reading and touch drills.
 */

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const midis = (s: string): number[] =>
  [...s.matchAll(/([A-G])(?: (sharp|flat))? (\d)/g)].map(([, l, acc, oct]) => 12 * (Number(oct) + 1) + LETTER_PC[l] + (acc === 'sharp' ? 1 : acc === 'flat' ? -1 : 0));
/** Grace notes said before a step's notes: "right hand grace note F 4 before ". */
const GRACES = /(?:(?:right|left) hand )?grace notes? ([^,]*?) before /;

/**
 * The steps on the staff's page, each as its MIDI notes, read from its description ("…: chord C 3 G 4, F 4, rest, …"),
 * leaving out grace notes said before them.
 */
export async function pageSteps(page: Page): Promise<number[][]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  return label.match(/(?:steps?|of \d+): ([^.]+)\./)![1].split(', ').filter((s) => s !== 'rest').map((s) => midis(s.replace(GRACES, '')));
}

type DynamicWord = 'piano' | 'mezzo piano' | 'mezzo forte' | 'forte';
/**
 * A step on the staff's page with its marks: its notes, the dynamic starting there if any, whether it is staccato or
 * accented, and a crescendo or diminuendo beginning or ending there.
 */
export interface MarkedStep {
  notes: number[]; dynamic?: DynamicWord; staccato: boolean; accent: boolean; begins?: 'crescendo' | 'diminuendo'; ends: boolean;
  /** Grace notes before it, and the key an ornament on it adds (a tone above, or below for a mordent). */
  graces: number[]; ornament?: number;
  /** The sustain pedal there: pressed, let up, or let up and pressed again. */
  pedal?: 'down' | 'up' | 'changed';
}
export async function markedSteps(page: Page): Promise<MarkedStep[]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  const items = label.match(/(?:steps?|of \d+): ([^.]+)\./)![1].split(', ').filter((s) => s !== 'rest');
  const notes = await pageSteps(page);
  return items.map((s, i) => ({
    graces: midis(s.match(GRACES)?.[1] ?? ''),
    ornament: ornamentKey(s, notes[i]),
    notes: notes[i], dynamic: s.match(/^(mezzo piano|mezzo forte|piano|forte) /)?.[1] as DynamicWord | undefined, staccato: s.includes('staccato'),
    accent: s.includes('accented'), begins: s.match(/\((crescendo|diminuendo) begins\)/)?.[1] as MarkedStep['begins'], ends: /(crescendo|diminuendo) ends/.test(s),
    pedal: s.match(/\(pedal (down|up|changed)\)/)?.[1] as MarkedStep['pedal'],
  }));
}

/** The key an ornament adds: a tone above its note (below, for a mordent), the left hand's lowest or else the highest. */
function ornamentKey(s: string, notes: number[]): number | undefined {
  const m = s.match(/\(((?:right|left) hand )?(trill|short trill|turn|mordent)\)/);
  if (!m) return undefined;
  const note = m[1] === 'left hand ' ? Math.min(...notes) : Math.max(...notes);
  return m[2] === 'mordent' ? note - 2 : note + 2;
}

/** Key speeds a pianist might use for each dynamic, how much a crescendo adds over its length, and an accent adds. */
const SPEEDS: Record<DynamicWord, number> = { piano: 35, 'mezzo piano': 55, 'mezzo forte': 75, forte: 100 };
const HAIRPIN = 30, ACCENT = 30;

/** Each step's key speed as marked: its dynamic's, growing or fading evenly through a hairpin, an accent harder. */
function markedSpeeds(steps: MarkedStep[]): number[] {
  let base = 80, ramp = 0, k = 0;
  return steps.map((s, i) => {
    if (s.dynamic) base = SPEEDS[s.dynamic];
    if (s.begins) {
      const end = steps.findIndex((x, j) => j >= i && x.ends);
      [ramp, k] = [(s.begins === 'crescendo' ? HAIRPIN : -HAIRPIN) / Math.max(1, end - i), 0];
    }
    const v = base + ramp * k++ + (s.accent ? ACCENT : 0);
    if (s.ends) [base, ramp] = [base + ramp * (k - 1), 0];
    return Math.round(Math.min(127, Math.max(1, v)));
  });
}

/**
 * Play steps from the stand-in MIDI keyboard as a pianist would, half a second apart on the page's clock: each
 * dynamic at its key speed, growing or fading through a crescendo or diminuendo, accents harder (or, without
 * `marked`, one speed for all); staccato notes let go at once, every other note held until the next is down; the
 * sustain pedal (CC 64) pressed just after its note sounds, let up with it, or both for a change (without `marked`,
 * not touched).
 * With `from`, the steps before it were played already (on an earlier page) and only set the key speeds of the rest;
 * `at` carries on the clock from there. Returns the clock where the next step would be played.
 */
export async function playMarked(page: Page, steps: MarkedStep[], marked: boolean, opts: { from?: number; at?: number } = {}): Promise<number> {
  let t = opts.at ?? (await page.evaluate(() => performance.now())) + 50, held: number[] = [];
  const speeds = marked ? markedSpeeds(steps) : steps.map(() => 80);
  for (const [i, s] of steps.entries()) {
    if (i < (opts.from ?? 0)) continue;
    const velocity = speeds[i];
    for (const m of held.filter((x) => s.notes.includes(x))) await sendMidi(page, [0x80, m, 0], t - 10);   // a key played again
    held = held.filter((x) => !s.notes.includes(x));
    // Grace notes just before the beat, and an ornament's other key just after it, as a pianist plays them.
    for (const [k, m] of s.graces.entries()) { await sendMidi(page, [0x90, m, velocity], t - 60 + 20 * k); await sendMidi(page, [0x80, m, 0], t - 50 + 20 * k); }
    for (const m of s.notes) await sendMidi(page, [0x90, m, velocity], t);
    if (s.ornament != null) { await sendMidi(page, [0x90, s.ornament, velocity], t + 40); await sendMidi(page, [0x80, s.ornament, 0], t + 60); }
    for (const m of held) await sendMidi(page, [0x80, m, 0], t + 30);
    held = [];
    if (marked && (s.pedal === 'up' || s.pedal === 'changed')) await sendMidi(page, [0xb0, 64, 0], t + 20);
    if (marked && (s.pedal === 'down' || s.pedal === 'changed')) await sendMidi(page, [0xb0, 64, 127], t + 120);
    if (s.staccato) for (const m of s.notes) await sendMidi(page, [0x80, m, 0], t + 100);
    else held = [...s.notes];
    t += 500;
  }
  for (const m of held) await sendMidi(page, [0x80, m, 0], t);
  return t;
}

/**
 * Play a drill longer than a page as marked (see `playMarked`), reading each page from the staff as it turns, so a
 * wedge that starts on one page and ends on the next is played as one.
 */
export async function playPages(page: Page, marked: boolean): Promise<void> {
  const staff = page.locator('svg.staff');
  let steps: MarkedStep[] = [], at: number | undefined;
  for (;;) {
    const label = (await staff.getAttribute('aria-label')) ?? '';
    const from = steps.length;
    steps = [...steps, ...(await markedSteps(page))];
    at = await playMarked(page, steps, marked, { from, at });
    const [, to, of] = label.match(/Steps \d+ to (\d+) of (\d+)/) ?? [];
    if (!to || to === of) return;
    await expect(staff).toHaveAttribute('aria-label', new RegExp(`Steps ${Number(to) + 1} to`));
  }
}


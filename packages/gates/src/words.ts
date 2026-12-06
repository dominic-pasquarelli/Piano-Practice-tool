/** Stage tests in words, for the app to show. Pure: dates and times are formatted by the caller. */
import type { GateSection } from '@ppt/curriculum';
import { PASSES_NEEDED, type GateStatus } from './rules';

export const SECTION_NAME: Record<GateSection, string> = { memory: 'From memory', staff: 'From the staff', listening: 'Listening' };

/** Formatters for a date ("5 Jan") and a time of day ("3:40 pm"). */
export interface WhenWords {
  date: (ms: number) => string;
  time: (ms: number) => string;
}

/** One line on where a stage's test stands, and whether it can be taken now. */
export function statusWords(s: GateStatus, when: WhenWords, now: number): { text: string; canTake: boolean } {
  const passes = (n: number, retest: boolean): string => {
    const x = n ? `pass ${n} of ${PASSES_NEEDED} done` : `${PASSES_NEEDED} passes on different days needed`;
    return retest ? `Retest: ${x}` : x[0].toUpperCase() + x.slice(1);
  };
  switch (s.state) {
    case 'locked': return { text: `Opens when ${s.missing} more of its ${s.total} skills are solid.`, canTake: false };
    case 'blocked': return { text: `Waits for the stage ${s.by} retest.`, canTake: false };
    case 'wait': {
      const at = s.until - now < 24 * 3600 * 1000 && new Date(s.until).getDate() !== new Date(now).getDate() ? `tomorrow at ${when.time(s.until)}` : when.time(s.until);
      const why = s.reason === 'today' ? 'One attempt a day.' : 'It waits 20 hours after practice with lit keys.';
      return { text: `${passes(s.passes, s.retest)}. Ready ${s.reason === 'today' ? 'tomorrow' : at}. ${why}`, canTake: false };
    }
    case 'ready': return { text: `Ready. ${passes(s.passes, s.retest)}.`, canTake: true };
    case 'passed': return { text: `Passed ${when.date(s.at)}.${Number.isFinite(s.checkDue) ? ` Next spot check ${when.date(s.checkDue)}.` : ''}`, canTake: false };
    case 'check': return { text: 'A short spot check is due.', canTake: true };
  }
}

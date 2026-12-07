/**
 * Buttons, pads and pedals on a MIDI keyboard, assigned to things the app does. Pure: a raw MIDI message goes
 * in, and out comes a note to play, an action, or nothing. Most keyboards send their drum pads as notes on
 * channel 10; those are not piano notes, so they are left out unless the player asks for them.
 */

/** A MIDI message, decoded. Channels are 1 to 16. */
export type MidiMessage =
  | { type: 'note'; on: boolean; channel: number; number: number; value: number }
  | { type: 'cc'; channel: number; number: number; value: number };

/** Note on and off, and controller changes; null for anything else (clock, pitch bend, aftertouch…). */
export function parseMidi(data: ArrayLike<number>): MidiMessage | null {
  if (data.length < 3) return null;
  const cmd = data[0] & 0xf0, channel = (data[0] & 0x0f) + 1, number = data[1], value = data[2];
  if (cmd === 0x90 || cmd === 0x80) return { type: 'note', on: cmd === 0x90 && value > 0, channel, number, value };
  if (cmd === 0xb0) return { type: 'cc', channel, number, value };
  return null;
}

/** Things a control can do. Each also has a computer key (see the app's shortcuts). */
export type ControlAction = 'start' | 'next' | 'loop' | 'slower' | 'faster';
export const CONTROL_ACTIONS: ControlAction[] = ['start', 'next', 'loop', 'slower', 'faster'];

/** One control: a note (a pad) or a controller number (a button or pedal), on a channel. */
export interface ControlBinding {
  type: 'note' | 'cc';
  channel: number;
  number: number;
}
export type ControlMap = Partial<Record<ControlAction, ControlBinding>>;

/** The drum channel most keyboards send their pads on. */
export const DRUM_CHANNEL = 10;
/** A controller counts as pressed when it goes from below this to this or above (buttons send 127, then 0). */
const PRESS_AT = 64;

/** The sustain pedal's controller number (MIDI CC 64). */
export const SUSTAIN_CC = 64;
/**
 * Whether a sustain message means the pedal is down: half-way or more. A pedal that works the other way round (some
 * send "down" when let up) is read `reversed`.
 */
export const sustainDown = (value: number, reversed = false): boolean => (value >= PRESS_AT) !== reversed;

const sameControl = (b: ControlBinding, m: MidiMessage): boolean => b.type === m.type && b.channel === m.channel && b.number === m.number;
export const controlOf = (m: MidiMessage): ControlBinding => ({ type: m.type, channel: m.channel, number: m.number });

/** A control in words, for Settings: "Pad 36 (channel 10)", "Button 115 (channel 1)". */
export function describeControl(b: ControlBinding): string {
  return `${b.type === 'note' ? (b.channel === DRUM_CHANNEL ? 'Pad' : 'Key') : 'Button'} ${b.number} (channel ${b.channel})`;
}

export type Route = { kind: 'note' } | { kind: 'action'; action: ControlAction } | { kind: 'none' };

/**
 * Decides what each message from the keyboard does. Assigned controls do their action when pressed and nothing
 * else; drum-channel notes are dropped unless `drumNotes`; other notes are played. While `learn` is set, the next
 * press of any control is handed to it instead (assigning a control in Settings).
 */
export class ControlRouter {
  map: ControlMap = {};
  drumNotes = false;
  learn: ((b: ControlBinding) => void) | null = null;
  /** Last value of each controller, to see a press as a crossing of the half-way mark. */
  private level = new Map<string, number>();

  route(m: MidiMessage): Route {
    const press = this.isPress(m);
    if (this.learn) {
      if (!press) return { kind: 'none' };
      const learn = this.learn;
      this.learn = null;
      learn(controlOf(m));
      return { kind: 'none' };
    }
    const action = (Object.keys(this.map) as ControlAction[]).find((a) => sameControl(this.map[a]!, m));
    if (action) return press ? { kind: 'action', action } : { kind: 'none' };
    if (m.type === 'note') return m.channel === DRUM_CHANNEL && !this.drumNotes ? { kind: 'none' } : { kind: 'note' };
    return { kind: 'none' };
  }

  /** Whether a message's control is assigned to an action (so it does that, and nothing else). */
  isAssigned(m: MidiMessage): boolean { return Object.values(this.map).some((b) => !!b && sameControl(b, m)); }

  private isPress(m: MidiMessage): boolean {
    if (m.type === 'note') return m.on;
    const k = `${m.channel}:${m.number}`, before = this.level.get(k) ?? 0;
    this.level.set(k, m.value);
    return before < PRESS_AT && m.value >= PRESS_AT;
  }
}

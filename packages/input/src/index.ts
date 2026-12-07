/** Turns devices into one normalised stream of note events. Knows nothing about exercises. */
import { type ControlAction, ControlRouter, SUSTAIN_CC, parseMidi, sustainDown } from './controls';

export interface NoteEvent {
  kind: 'on' | 'off';
  midi: number;
  /** 0-1 */
  velocity: number;
  /** ms, performance.now() timebase */
  time: number;
  /** 'webmidi:<device name>' | 'keyboard' | 'pointer' */
  source: string;
  /** True for inputs that cannot hold several keys at once (mouse/touch): consumers may latch correct notes. */
  latch?: boolean;
}

export type NoteListener = (e: NoteEvent) => void;

/** The sustain pedal down or up, at a time (ms, performance.now() timebase, as notes are). */
export interface PedalMove {
  down: boolean;
  time: number;
}

/** A MIDI device's notes have the source 'webmidi:<device name>'. */
const MIDI_PREFIX = 'webmidi:';
/** The source of notes from the MIDI device `name`. */
export const midiSource = (name: string): string => `${MIDI_PREFIX}${name}`;
/** The MIDI device a source names, or null for the computer keyboard and the on-screen keys. */
export const midiDevice = (source: string): string | null => (source.startsWith(MIDI_PREFIX) ? source.slice(MIDI_PREFIX.length) : null);
/**
 * Played on a MIDI keyboard: the player's own keys, which tell how hard each is struck (its velocity is measured,
 * not a stand-in) and which keys the keyboard has.
 */
export const fromMidi = (e: Pick<NoteEvent, 'source'>): boolean => midiDevice(e.source) !== null;

export interface NoteSource {
  readonly id: string;
  subscribe(listener: NoteListener): () => void;
}

class Emitter implements NoteSource {
  private listeners = new Set<NoteListener>();
  constructor(readonly id: string) {}
  subscribe(listener: NoteListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  protected emit(e: NoteEvent): void { this.listeners.forEach((l) => l(e)); }
}

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** On-screen keys: the UI calls press/release. */
export class PointerSource extends Emitter {
  constructor() { super('pointer'); }
  press(midi: number): void { this.emit({ kind: 'on', midi, velocity: 0.7, time: now(), source: this.id, latch: true }); }
  release(midi: number): void { this.emit({ kind: 'off', midi, velocity: 0, time: now(), source: this.id, latch: true }); }
}

/** Computer keyboard: A S D F G H J K = white keys from `base`, W E T Y U = black keys. */
export class KeyboardSource extends Emitter {
  static readonly OFFSETS: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12 };
  /** MIDI note of the A key. */
  base = 60;
  private held = new Map<string, number>();
  constructor() { super('keyboard'); }

  /** Start listening on `target` (usually window). Returns a function that stops. */
  attach(target: Pick<Window, 'addEventListener' | 'removeEventListener'>): () => void {
    const down = (ev: KeyboardEvent): void => {
      if (ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey || isTyping(ev)) return;
      const off = KeyboardSource.OFFSETS[ev.key.toLowerCase()];
      if (off === undefined || this.held.has(ev.code)) return;
      const midi = this.base + off;
      this.held.set(ev.code, midi);
      this.emit({ kind: 'on', midi, velocity: 0.7, time: ev.timeStamp || now(), source: this.id });
    };
    const up = (ev: KeyboardEvent): void => {
      const midi = this.held.get(ev.code);
      if (midi === undefined) return;
      this.held.delete(ev.code);
      this.emit({ kind: 'off', midi, velocity: 0, time: ev.timeStamp || now(), source: this.id });
    };
    target.addEventListener('keydown', down as EventListener);
    target.addEventListener('keyup', up as EventListener);
    return () => {
      target.removeEventListener('keydown', down as EventListener);
      target.removeEventListener('keyup', up as EventListener);
    };
  }
}

/** Inputs that take no letters, so the computer keyboard can still play while one has focus (e.g. after dragging a slider). */
const KEYLESS_INPUTS = ['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color'];

export function isTyping(ev: Pick<KeyboardEvent, 'target'>): boolean {
  const t = ev.target as { tagName?: string; type?: string; isContentEditable?: boolean } | null;
  if (!t) return false;
  if (t.tagName === 'INPUT') return !KEYLESS_INPUTS.includes(t.type ?? 'text');
  return t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || !!t.isContentEditable;
}

export interface MidiStatus {
  supported: boolean;
  /**
   * 'idle' before connect() is called; 'denied' if the user or browser refused permission;
   * 'unavailable' if MIDI could not start for another reason, e.g. no MIDI system on the computer.
   */
  state: 'idle' | 'ready' | 'denied' | 'unavailable';
  devices: string[];
  /** The browser's error name when MIDI did not start, for the Settings screen. */
  error?: string;
}

/** What a failed requestMIDIAccess means: a refused permission, or MIDI not working on this computer. */
export function midiFailure(error: unknown): Pick<MidiStatus, 'state' | 'error'> {
  const name = (error as { name?: string } | null)?.name ?? 'Error';
  return { state: name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable', error: name };
}

/** Decode a raw MIDI message into a note event, or null for anything that is not note on/off. */
export function decodeMidi(data: ArrayLike<number>, time: number, source: string): NoteEvent | null {
  const cmd = data[0] & 0xf0;
  if (cmd === 0x90 && data[2] > 0) return { kind: 'on', midi: data[1], velocity: data[2] / 127, time, source };
  if (cmd === 0x80 || cmd === 0x90) return { kind: 'off', midi: data[1], velocity: 0, time, source };
  return null;
}

/**
 * Web MIDI: every connected input device, hot-plug aware. Notes are played; controls assigned in `router` do
 * their action instead (see controls.ts), and drum-channel notes are dropped unless asked for.
 */
export class WebMidiSource extends Emitter {
  status: MidiStatus = { supported: typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator, state: 'idle', devices: [] };
  readonly router = new ControlRouter();
  private statusListeners = new Set<(s: MidiStatus) => void>();
  private controlListeners = new Set<(a: ControlAction) => void>();
  private pedalListeners = new Set<(e: PedalMove) => void>();
  private pedalState = { down: false, heard: false };
  /** A sustain pedal that sends "down" when it is let up (some do): read it the other way round. */
  pedalReversed = false;
  constructor() { super('webmidi'); }

  /** The sustain pedal: down or up now, and whether one has been heard at all since the app started. */
  get pedal(): { down: boolean; heard: boolean } { return this.pedalState; }

  /** Each message from the sustain pedal (CC 64) not assigned to an action: down or up, read past `pedalReversed`. */
  onPedal(listener: (e: PedalMove) => void): () => void {
    this.pedalListeners.add(listener);
    return () => this.pedalListeners.delete(listener);
  }

  /** Actions from assigned controls. */
  onControl(listener: (a: ControlAction) => void): () => void {
    this.controlListeners.add(listener);
    return () => this.controlListeners.delete(listener);
  }

  /** One raw message from a device, as Web MIDI delivers it. */
  receive(data: ArrayLike<number>, time: number, source: string): void {
    const m = parseMidi(data);
    if (!m) return;
    const r = this.router.route(m);
    if (r.kind === 'action') this.controlListeners.forEach((l) => l(r.action));
    else if (r.kind === 'note' && m.type === 'note') this.emit({ kind: m.on ? 'on' : 'off', midi: m.number, velocity: m.on ? m.value / 127 : 0, time, source });
    else if (m.type === 'cc' && m.number === SUSTAIN_CC && !this.router.isAssigned(m)) {
      const down = sustainDown(m.value, this.pedalReversed);
      this.pedalState = { down, heard: true };
      this.pedalListeners.forEach((l) => l({ down, time }));
    }
  }

  onStatus(listener: (s: MidiStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }
  private setStatus(patch: Partial<MidiStatus>): void {
    this.status = { ...this.status, ...patch };
    this.statusListeners.forEach((l) => l(this.status));
  }

  async connect(): Promise<void> {
    if (!this.status.supported) return;
    try {
      const access = await navigator.requestMIDIAccess();
      const refresh = (): void => {
        const inputs = [...access.inputs.values()];
        for (const input of inputs) {
          const source = midiSource(input.name ?? 'device');
          input.onmidimessage = (msg) => { if (msg.data) this.receive(msg.data, msg.timeStamp || now(), source); };
        }
        this.setStatus({ state: 'ready', error: undefined, devices: inputs.filter((i) => i.state !== 'disconnected').map((i) => i.name ?? 'MIDI device') });
      };
      access.onstatechange = refresh;
      refresh();
    } catch (e) {
      this.setStatus({ ...midiFailure(e), devices: [] });
    }
  }
}

/** Merge several sources into one. */
export function mergeSources(...sources: NoteSource[]): NoteSource {
  return {
    id: sources.map((s) => s.id).join('+'),
    subscribe(listener) {
      const offs = sources.map((s) => s.subscribe(listener));
      return () => offs.forEach((off) => off());
    },
  };
}
export * from './range';
export * from './controls';

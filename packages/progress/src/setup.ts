import type { KeyValue } from './index';

/** The steps of getting set up: a key arrives from a MIDI keyboard, its size chosen, sound heard, latency measured. */
export type SetupStep = 'midi' | 'size' | 'sound' | 'latency';
export const SETUP_STEPS: readonly SetupStep[] = ['midi', 'size', 'sound', 'latency'];

export interface SetupState {
  /** When each step was first done. */
  done: Partial<Record<SetupStep, number>>;
  /** When the player hid the checklist, if they did. */
  hiddenAt?: number;
}

/** The setup state with a step marked done (the first time only). */
export function withStepDone(state: SetupState, step: SetupStep, at: number): SetupState {
  return state.done[step] != null ? state : { ...state, done: { ...state.done, [step]: at } };
}

/** Steps not done yet, in order. */
export const stepsLeft = (state: SetupState): SetupStep[] => SETUP_STEPS.filter((s) => state.done[s] == null);

/** Whether the checklist is still worth showing: a step is left and it has not been hidden. */
export const setupShown = (state: SetupState): boolean => state.hiddenAt == null && stepsLeft(state).length > 0;

/** The setup checklist's state, kept with the player's other data. */
export class SetupStore {
  private data: SetupState = { done: {} };
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.setup.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) { const d = JSON.parse(raw) as Partial<SetupState>; this.data = { done: { ...d.done }, hiddenAt: d.hiddenAt }; }
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get state(): SetupState { return this.data; }

  /** Mark a step done; does nothing if it already is. */
  mark(step: SetupStep, at = Date.now()): void { this.save(withStepDone(this.data, step, at)); }

  /** Hide the checklist (`at`), or show it again (null). */
  hide(at: number | null = Date.now()): void { this.save({ ...this.data, hiddenAt: at ?? undefined }); }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private save(next: SetupState): void {
    if (next === this.data || (next.hiddenAt === this.data.hiddenAt && next.done === this.data.done)) return;
    this.data = next;
    try { this.kv?.setItem(this.key, JSON.stringify(this.data)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
  }
}

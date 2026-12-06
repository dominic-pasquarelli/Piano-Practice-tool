import type { GateSection } from '@ppt/curriculum';
import type { KeyValue } from '@ppt/progress';
import { type GateBook, type ItemResult, applyResult, clearRefresh, emptyBook } from './rules';

/** Stage test results, saved under one key. Everything it does is in the pure functions of rules.ts. */
export class GateStore {
  private data: GateBook = emptyBook();
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.gates.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.data = { ...emptyBook(), ...JSON.parse(raw) };
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get book(): GateBook { return this.data; }

  /** A finished test or spot check of `stage`. */
  result(stage: number, kind: 'test' | 'check', items: ItemResult[], now: number): void {
    this.set(applyResult(this.data, stage, kind, items, now));
  }

  /** A practice run in a condition: takes the skill off the refresh list if it went well. */
  practised(skill: string, see: GateSection, accuracy: number): void {
    const next = clearRefresh(this.data, skill, see, accuracy);
    if (next !== this.data) this.set(next);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(next: GateBook): void {
    this.data = next;
    try { this.kv?.setItem(this.key, JSON.stringify(next)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
  }
}

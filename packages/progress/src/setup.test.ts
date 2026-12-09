import { describe, expect, it } from 'vitest';
import { type KeyValue, SETUP_STEPS, SetupStore, setupShown, stepsLeft, withStepDone } from './index';

const mem = (): KeyValue => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};

describe('setup checklist', () => {
  it('keeps when each step was first done, and is saved', () => {
    const kv = mem(), s = new SetupStore(kv);
    let heard = 0;
    s.subscribe(() => heard++);
    expect(stepsLeft(s.state)).toEqual(SETUP_STEPS);
    s.mark('sound', 10);
    s.mark('sound', 20);                     // already done: no change, no notice
    s.mark('midi', 30);
    expect(new SetupStore(kv).state.done).toEqual({ sound: 10, midi: 30 });
    expect(stepsLeft(s.state)).toEqual(['size', 'latency']);
    expect(heard).toBe(2);
  });

  it('shows while a step is left and it has not been hidden', () => {
    const kv = mem(), s = new SetupStore(kv);
    expect(setupShown(s.state)).toBe(true);
    s.hide(5);
    expect([setupShown(s.state), new SetupStore(kv).state.hiddenAt]).toEqual([false, 5]);
    s.hide(null);
    expect(setupShown(new SetupStore(kv).state)).toBe(true);
    const all = SETUP_STEPS.reduce((st, step) => withStepDone(st, step, 1), s.state);
    expect(setupShown(all)).toBe(false);
  });

  it('starts empty from missing or broken storage', () => {
    const kv = mem();
    kv.setItem('ppt.setup.v1', '{oops');
    expect(new SetupStore(kv).state).toEqual({ done: {} });
    expect(new SetupStore(null).state).toEqual({ done: {} });
  });
});

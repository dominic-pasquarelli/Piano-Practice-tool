import { describe, expect, it } from 'vitest';
import { type ControlAction, ControlRouter, WebMidiSource, describeControl, parseMidi, sustainDown } from './index';

describe('MIDI messages', () => {
  it('reads notes and controllers with their channel', () => {
    expect(parseMidi([0x99, 36, 100])).toEqual({ type: 'note', on: true, channel: 10, number: 36, value: 100 });
    expect(parseMidi([0x90, 60, 0])).toMatchObject({ type: 'note', on: false, channel: 1 });
    expect(parseMidi([0xb0, 115, 127])).toEqual({ type: 'cc', channel: 1, number: 115, value: 127 });
    expect(parseMidi([0xe0, 0, 64])).toBeNull();                                // pitch bend
    expect(parseMidi([0xf8])).toBeNull();                                       // clock
  });
});

describe('controls', () => {
  const pad = parseMidi([0x99, 40, 90])!, padUp = parseMidi([0x89, 40, 0])!;
  const button = (v: number) => parseMidi([0xb0, 115, v])!;

  it('plays notes, but not the drum pads unless asked', () => {
    const r = new ControlRouter();
    expect(r.route(parseMidi([0x90, 60, 90])!)).toEqual({ kind: 'note' });
    expect(r.route(pad)).toEqual({ kind: 'none' });
    r.drumNotes = true;
    expect(r.route(pad)).toEqual({ kind: 'note' });
  });

  it('does an assigned control’s action once a press, and plays nothing for it', () => {
    const r = new ControlRouter();
    r.map = { next: { type: 'note', channel: 10, number: 40 }, loop: { type: 'cc', channel: 1, number: 115 } };
    r.drumNotes = true;
    expect(r.route(pad)).toEqual({ kind: 'action', action: 'next' });
    expect(r.route(padUp)).toEqual({ kind: 'none' });
    expect(r.route(button(127))).toEqual({ kind: 'action', action: 'loop' });
    expect(r.route(button(127))).toEqual({ kind: 'none' });                     // held: no repeat
    expect(r.route(button(0))).toEqual({ kind: 'none' });
    expect(r.route(button(100))).toEqual({ kind: 'action', action: 'loop' });
  });

  it('learns the next control pressed, without playing it', () => {
    const r = new ControlRouter(), learned: unknown[] = [];
    r.learn = (b) => learned.push(b);
    expect(r.route(button(0))).toEqual({ kind: 'none' });                       // a release is not a press
    expect(r.route(button(127))).toEqual({ kind: 'none' });
    expect(learned).toEqual([{ type: 'cc', channel: 1, number: 115 }]);
    expect(r.learn).toBeNull();
    expect(describeControl({ type: 'cc', channel: 1, number: 115 })).toBe('Button 115 (channel 1)');
    expect(describeControl({ type: 'note', channel: 10, number: 40 })).toBe('Pad 40 (channel 10)');
  });

  it('reaches the app from the MIDI source: notes as notes, controls as actions', () => {
    const midi = new WebMidiSource(), notes: number[] = [], actions: ControlAction[] = [];
    midi.subscribe((e) => notes.push(e.midi));
    midi.onControl((a) => actions.push(a));
    midi.router.map = { start: { type: 'cc', channel: 1, number: 64 } };          // e.g. the sustain pedal
    midi.receive([0x90, 60, 100], 1, 'webmidi:test');
    midi.receive([0x80, 60, 0], 2, 'webmidi:test');
    midi.receive([0xb0, 64, 127], 3, 'webmidi:test');
    midi.receive([0x99, 36, 100], 4, 'webmidi:test');
    expect(notes).toEqual([60, 60]);
    expect(actions).toEqual(['start']);
  });
});

describe('the sustain pedal', () => {
  it('reads CC 64 half-way or more as down, or the other way round for a reversed pedal', () => {
    expect([0, 63, 64, 127].map((v) => sustainDown(v))).toEqual([false, false, true, true]);
    expect([0, 127].map((v) => sustainDown(v, true))).toEqual([true, false]);
  });

  it('reaches the app as pedal moves, with its state, unless the pedal is assigned to an action', () => {
    const midi = new WebMidiSource(), moves: { down: boolean; time: number }[] = [];
    midi.onPedal((e) => moves.push(e));
    expect(midi.pedal).toEqual({ down: false, heard: false });
    midi.receive([0xb0, 64, 127], 5, 'webmidi:test');
    midi.receive([0xb0, 64, 0], 9, 'webmidi:test');
    midi.receive([0xb0, 1, 127], 10, 'webmidi:test');                             // the mod wheel: not the pedal
    expect(moves).toEqual([{ down: true, time: 5 }, { down: false, time: 9 }]);
    midi.pedalReversed = true;
    midi.receive([0xb0, 64, 0], 12, 'webmidi:test');
    expect(midi.pedal).toEqual({ down: true, heard: true });
    midi.router.map = { start: { type: 'cc', channel: 1, number: 64 } };
    midi.receive([0xb0, 64, 127], 15, 'webmidi:test');
    expect(moves).toHaveLength(3);
  });
});

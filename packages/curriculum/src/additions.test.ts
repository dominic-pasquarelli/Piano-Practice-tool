import { describe, expect, it } from 'vitest';
import { noteName } from '@ppt/theory';
import { drillById, expand, lessonsOpening, prerequisites } from './index';

const ex = (id: string, key: string, hand: 'L' | 'R' | 'B') => expand(drillById(id)!, key, hand);
const labels = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.label).join(' ');
const fingers = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.expect.map((n) => n.finger).join('')).join(' ');
const midis = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.expect.map((n) => n.midi));

describe('harmonic minor scales', () => {
  it('plays the parallel harmonic minor with its fingering', () => {
    expect(ex('minor.up', 'A', 'R').title).toBe('A harmonic minor scale, up');
    expect(labels('minor.up', 'A', 'R')).toBe('A B C D E F G♯ A');
    expect(labels('minor.up', 'C', 'R')).toBe('C D E♭ F G A♭ B C');
    expect(fingers('minor.up', 'F#', 'R')).toBe('3 4 1 2 3 1 2 3');
  });
  it('uses the easier enharmonic tonic for D♭ and A♭', () => {
    expect(ex('minor.up', 'Db', 'R').title).toBe('C♯ harmonic minor scale, up');
    expect(labels('minor.up', 'Ab', 'R')).toBe('G♯ A♯ B C♯ D♯ E F𝄪 G♯'.replace('F𝄪', 'F♯♯'));
    expect(ex('five.minor', 'Db', 'R').title).toBe('C♯ minor five-finger pattern');
  });
});

describe('seventh chords', () => {
  it('walks the diatonic sevenths in root position and returns to Imaj7', () => {
    expect(labels('seventh.diatonic', 'C', 'R')).toBe('Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5 Cmaj7');
    expect(midis('seventh.diatonic', 'C', 'R')[0]).toEqual([60, 64, 67, 71]);
    expect(midis('seventh.diatonic', 'C', 'R')[7]).toEqual([60, 64, 67, 71]);
    expect(fingers('seventh.diatonic', 'C', 'L').split(' ')[0]).toBe('5321');
  });
  it('voice-leads ii7 – V7 – Imaj7 with four-note fingerings', () => {
    const e = ex('prog7.251', 'C', 'R');
    expect(e.steps.map((s) => s.roman)).toEqual(['ii7', 'V7', 'Imaj7']);
    for (const s of e.steps) expect(s.expect).toHaveLength(4);
    expect(e.steps[1].label).toMatch(/^G7/);
  });
});

describe('left-hand patterns', () => {
  it('plays chord roots between F2 and E3 with the fifth finger', () => {
    expect(midis('lh.root.1451', 'C', 'L')).toEqual([[48], [41], [43], [48]]);
    expect(fingers('lh.root.1451', 'C', 'L')).toBe('5 5 5 5');
  });
  it('adds the fifth, or breaks the chord into root, fifth, octave, fifth', () => {
    expect(midis('lh.fifth.1564', 'C', 'L')[2]).toEqual([45, 52]);              // Am: A2 + E3
    expect(midis('lh.broken.1451', 'C', 'L').slice(0, 4).flat()).toEqual([48, 55, 60, 55]);
    expect(fingers('lh.broken.1451', 'C', 'L').split(' ').slice(0, 4).join('')).toBe('5212');
    expect(ex('lh.broken.1451', 'C', 'L').kind).toBe('sequence');
  });
});

describe('key signatures', () => {
  const sig = (id: string, key: string) => expand(drillById(id)!, key, 'R').signature;
  it('writes major drills in their key and minor drills in the relative major', () => {
    expect(sig('scale.up', 'Eb')).toEqual({ accidental: -1, count: 3 });
    expect(sig('minor.up', 'Db')).toEqual({ accidental: 1, count: 4 });      // C♯ minor: E major's four sharps
    expect(sig('minor.up', 'C')).toEqual({ accidental: -1, count: 3 });
    expect(sig('prog.1564', 'C')).toEqual({ accidental: 0, count: 0 });
  });
});

describe('orientation', () => {
  it('prompts finger numbers in the five-finger position of the key', () => {
    const e = ex('orient.fingers', 'G', 'R');
    expect(e.steps.slice(0, 3).map((s) => `${s.label}:${s.roman}`)).toEqual(['1:G', '3:B', '5:D']);
    expect(fingers('orient.fingers', 'C', 'L').split(' ').slice(0, 3)).toEqual(['1', '3', '5']);
    expect(midis('orient.fingers', 'C', 'L')[0]).toEqual([55]);                        // left thumb on G3
  });
  it('asks for the notes of the key in a mixed order, from the name alone', () => {
    expect(labels('orient.find', 'D', 'R')).toBe('D A F♯ B E G C♯ D');
    expect(ex('orient.find', 'D', 'R').steps[2].detail).toBe('Degree 3: the lowest of the three black keys');          // F♯
    expect(ex('orient.find', 'F#', 'R').steps.find((s) => s.label === 'E♯')!.detail).toBe('Degree 7: the white key F, just left of the three black keys');
    expect(drillById('orient.find')!.recall).toBe(true);
  });
  it('finds the tonic in every octave of the keyboard, left hand below middle C', () => {
    const e = ex('orient.octaves', 'C', 'B');
    expect(e.steps.map((s) => s.label)).toEqual(['C2', 'C3', 'C4', 'C5', 'C6']);
    expect(e.steps.map((s) => s.expect[0].hand).join('')).toBe('LLRRR');
    expect(labels('orient.octaves', 'A', 'B')).toBe('A2 A3 A4 A5');
  });
});

describe('two-octave scales', () => {
  it('uses the one-octave fingering twice, with the middle tonic carrying the pattern on', () => {
    expect(fingers('scale2.updown', 'C', 'R').split(' ').slice(0, 15).join('')).toBe('123123412312345');
    expect(fingers('scale2.updown', 'C', 'L').split(' ').slice(0, 15).join('')).toBe('543213214321321');
    expect(fingers('scale2.updown', 'B', 'L').split(' ').slice(0, 15).join('')).toBe('432143213214321');
    expect(fingers('scale2.updown', 'Bb', 'R').split(' ').slice(0, 15).join('')).toBe('412312341231234');
  });
  it('fits two octaves up and back inside the 49 keys in every key and hand', () => {
    for (const key of ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F']) for (const hand of ['L', 'R', 'B'] as const) {
      for (const id of ['scale2.updown', 'minor2.updown']) {
        const all = midis(id, key, hand).flat();
        expect(Math.min(...all), `${id} ${key} ${hand}`).toBeGreaterThanOrEqual(36);
        expect(Math.max(...all), `${id} ${key} ${hand}`).toBeLessThanOrEqual(84);
        expect(ex(id, key, hand).steps).toHaveLength(29);
      }
    }
    expect(midis('scale2.updown', 'C', 'R')[0]).toEqual([60]);
    expect(midis('scale2.updown', 'D', 'R')[14]).toEqual([74]);                       // D3 to D5
  });
});

describe('left-hand patterns', () => {
  it('plays root and octave together', () => {
    expect(midis('lh.octave.6415', 'C', 'L')[0]).toEqual([45, 57]);                    // A2 A3
    expect(fingers('lh.octave.6415', 'C', 'L')).toBe('51 51 51 51');
  });
  it('alternates seventh and third shells so the top note moves by step', () => {
    expect(midis('lh.shell.251', 'C', 'L')).toEqual([[50, 60], [55, 59], [48, 59]]);  // D3+C4, G3+B3, C3+B3
    expect(fingers('lh.shell.251', 'C', 'L')).toBe('51 31 51');
    expect(ex('lh.shell.251', 'C', 'L').steps.map((s) => s.detail)).toEqual(['ii7 · root and seventh', 'V7 · root and third', 'Imaj7 · root and seventh']);
  });
  it('holds the bass under chord tones in the stage 6 exit check', () => {
    const e = ex('tones.1564', 'C', 'B');
    expect(e.steps).toHaveLength(16);
    expect(e.steps[0].expect.map((n) => `${n.hand}${n.midi}`)).toEqual(['L48', 'R60']);
    expect(e.steps.slice(0, 4).map((s) => s.label).join(' ')).toBe('C E G E');
    expect(e.steps.slice(1, 4).every((s) => s.expect.every((n) => n.hand === 'R'))).toBe(true);
    expect(e.steps[4].expect.map((n) => `${n.hand}${n.midi}`)).toEqual(['L43', 'R59']);   // G in the bass, G/B voicing
  });
});

describe('progressions in minor keys', () => {
  const romans = (id: string, key: string) => ex(id, key, 'R').steps.map((s) => s.roman).join(' ');
  const names = (id: string, key: string, step: number) => ex(id, key, 'R').steps[step].expect.map((n) => noteName(n.spelling)).sort().join(' ');

  it('plays in the parallel minor with a major dominant', () => {
    expect(ex('mprog.1451', 'C', 'R').title).toBe('i – iv – V – i in C minor');
    expect(romans('mprog.1451', 'C')).toBe('i iv V i');
    expect(names('mprog.1451', 'C', 2)).toBe('B D G');
    expect(romans('mprog.1673', 'C')).toBe('i VI III VII');
    expect(names('mprog.1673', 'C', 3)).toBe('B♭ D F');
    expect(names('mprog.1451', 'C', 0)).toBe('C E♭ G');
  });

  it('spells the dominant from the chord: B♯ in C♯ minor, not C', () => {
    expect(ex('mprog.1451', 'Db', 'R').title).toBe('i – iv – V – i in C♯ minor');
    expect(names('mprog.1451', 'Db', 2)).toBe('B♯ D♯ G♯');
    expect(names('mprog.1673', 'Db', 3)).toBe('B D♯ F♯');            // VII: the natural seventh
    expect(ex('mprog.1451', 'Db', 'R').signature).toEqual({ accidental: 1, count: 4 });
  });

  it('adds the bass in the left hand, and plays the minor ii–V–i in sevenths', () => {
    const bass = ex('mbass.1451', 'A', 'B').steps.map((s) => s.expect.find((n) => n.hand === 'L')!.midi);
    expect(bass).toEqual([45, 50, 52, 45]);                          // A2 D3 E3 A2
    expect(romans('mprog7.251', 'C')).toBe('iiø7 V7 i7');
    expect(names('mprog7.251', 'C', 0)).toBe('A♭ C D F');
    expect(names('mprog7.251', 'C', 1)).toBe('B D F G');
    expect(ex('mprog7.251', 'C', 'R').steps.every((s) => s.expect.length === 4)).toBe(true);
  });
});

describe('more seventh-chord progressions', () => {
  it('voice-leads the turnaround and the circle of fifths', () => {
    expect(ex('prog7.1625', 'C', 'R').steps.map((s) => s.roman).join(' ')).toBe('Imaj7 vi7 ii7 V7');
    expect(ex('prog7.36251', 'F', 'R').steps.map((s) => s.roman).join(' ')).toBe('iii7 vi7 ii7 V7 Imaj7');
    for (const id of ['prog7.1625', 'prog7.36251']) {
      for (const hand of ['R', 'L'] as const) {
        const m = midis(id, 'C', hand);
        // Closest voicings: no voice moves more than a third between chords.
        for (let i = 1; i < m.length; i++) {
          const moves = m[i].map((x, j) => Math.abs(x - m[i - 1][j]));
          expect(Math.max(...moves)).toBeLessThanOrEqual(4);
        }
      }
    }
  });
});

describe('the left hand in minor keys', () => {
  const names = (id: string, key: string, hand: 'L' | 'B') => ex(id, key, hand).steps.map((s) => s.expect.filter((n) => n.hand === 'L').map((n) => noteName(n.spelling)).join('+')).join(' ');

  it('plays roots, root and fifth, and broken chords in the parallel minor', () => {
    expect(ex('mlh.root.1451', 'A', 'L').title).toBe('Bass roots: i – iv – V – i in A minor');
    expect(midis('mlh.root.1451', 'A', 'L').flat()).toEqual([45, 50, 52, 45]);           // A2 D3 E3 A2
    expect(names('mlh.fifth.1673', 'C', 'L')).toBe('C+G A♭+E♭ E♭+B♭ B♭+F');
    expect(names('mlh.broken.1451', 'Db', 'L').split(' ').slice(8, 12).join(' ')).toBe('G♯ D♯ G♯ D♯');
    expect(ex('mlh.broken.1451', 'Db', 'L').steps[8].label).toBe('G♯');
  });

  it('plays shells for the minor ii–V–i, and bass under chord tones', () => {
    expect(names('mlh.shell.251', 'C', 'L')).toBe('D+C G+B C+B♭');
    expect(fingers('mlh.shell.251', 'C', 'L')).toBe('51 31 51');
    const tones = ex('mtones.1673', 'C', 'B');
    expect(tones.steps).toHaveLength(16);
    expect(names('mtones.1673', 'C', 'B').split(' ').filter(Boolean)).toEqual(['C', 'A♭', 'E♭', 'B♭']);
    expect(tones.signature).toEqual({ accidental: -1, count: 3 });
  });

  it('plays two-octave harmonic minor with the one-octave fingering twice', () => {
    expect(ex('minor2.updown', 'A', 'R').title).toBe('A harmonic minor scale, two octaves');
    expect(fingers('minor2.updown', 'A', 'R').split(' ').slice(0, 15).join('')).toBe('123123412312345');
    expect(ex('minor2.updown', 'A', 'R').steps.map((s) => s.label).slice(0, 15).join(' ')).toBe('A B C D E F G♯ A B C D E F G♯ A');
  });
});

describe('V7 between triads (stage 5)', () => {
  it('plays I – IV – V7 – I with a four-note dominant in close position', () => {
    expect(labels('prog.145v7', 'C', 'R')).toBe('C F/C G7/B C');
    expect(midis('prog.145v7', 'C', 'R')[2]).toEqual([59, 62, 65, 67]);            // B D F G
    expect(fingers('prog.145v7', 'C', 'R')).toBe('135 135 1245 135');                     // F/C is a second inversion
    expect(ex('prog.145v7', 'C', 'L').steps[2].expect).toHaveLength(4);
    expect(drillById('prog.145v7')!.stage).toBe(5);
  });
});

describe('drills from the research', () => {
  it('ends the minor ii–V–i on a minor sixth chord', () => {
    expect(labels('mprog6.251', 'C', 'R').split(' ').map((l) => l.split('/')[0])).toEqual(['Dm7♭5', 'G7', 'Cm6']);
    const last = ex('mprog6.251', 'C', 'R').steps[2];
    expect(last.expect.map((n) => n.midi % 12).sort((a, b) => a - b)).toEqual([0, 3, 7, 9]);    // C E♭ G A
    expect(ex('mprog6.251', 'Db', 'R').steps[2].label.split('/')[0]).toBe('C♯m6');
  });
  it('plays shells with the third a tenth above the root, root on finger 5', () => {
    const e = ex('lh.shell10.251', 'C', 'L');
    expect(e.steps.map((s) => s.detail)).toEqual(['ii7 · root and seventh', 'V7 · root and tenth', 'Imaj7 · root and seventh']);
    expect(e.steps.map((s) => s.expect.map((n) => n.midi))).toEqual([[50, 60], [43, 59], [48, 59]]);  // D3+C4, G2+B3, C3+B3
    expect(fingers('lh.shell10.251', 'C', 'L')).toBe('51 51 51');
  });
});

describe('triads (docs/09-tracks.md)', () => {
  it('plays major and minor on the key note, the third a half step lower, then back', () => {
    expect(labels('triad.mm', 'D', 'R')).toBe('D Dm D');
    expect(midis('triad.mm', 'D', 'R')[1]).toEqual([62, 65, 69]);
    expect(ex('triad.mm', 'D', 'R').title).toBe('D – Dm – D');
  });

  it('breaks the triad low, middle, top, middle in each position, fingered as the block chord, ending on the root', () => {
    const notes = ex('triad.broken', 'C', 'R').steps.map((s) => s.expect[0]);
    expect(notes.map((n) => n.midi)).toEqual([60, 64, 67, 64, 64, 67, 72, 67, 67, 72, 76, 72, 72, 76, 79, 76, 72]);
    expect(notes.map((n) => n.finger).join('')).toBe('13531252135313531');
    expect(fingers('triad.broken', 'G', 'L').split(' ').slice(0, 12).join('')).toBe('531353135212');
    expect(ex('triad.broken', 'C', 'B').steps[0].expect.map((n) => n.hand)).toEqual(['L', 'R']);
    expect(ex('triad.broken', 'C', 'R').steps.at(-1)!.dur).toBe(2);
  });

  it('walks the chords of the key in one inversion, no higher than root position climbs', () => {
    expect(labels('diatonic.inv1', 'C', 'R')).toBe('C/E Dm/F Em/G F/A G/B Am/C B°/D C/E');
    expect(midis('diatonic.inv1', 'C', 'R')[0]).toEqual([52, 55, 60]);
    expect(midis('diatonic.inv2', 'C', 'R')[7]).toEqual([67, 72, 76]);
    expect(fingers('diatonic.inv1', 'C', 'R').split(' ')[0]).toBe('125');
    expect(fingers('diatonic.inv2', 'C', 'L').split(' ')[0]).toBe('521');
    expect(ex('diatonic.inv2', 'F', 'R').title).toBe('Chords of F major in second inversion');
    expect(midis('diatonic', 'C', 'R')[0]).toEqual([60, 64, 67]);            // root position as it was
  });

  it('opens from the triads lesson and the inversions lesson, in order, with all four kinds by the chords of the key', () => {
    const first = (drill: string) => prerequisites({ drill, key: 'C', hand: drillById(drill)!.hands[0] }).map((r) => r.drill);
    expect(first('triad.I')).toEqual(['triad.mm']);
    expect(first('triad.broken')).toEqual(['triad.I']);
    expect(first('diatonic')).toEqual(['triad.vi']);
    expect([first('diatonic.inv1'), first('diatonic.inv2'), first('kinds.triads'), first('prog.1451')]).toEqual([['diatonic'], ['diatonic.inv1'], ['diatonic'], ['diatonic']]);
    expect(drillById('kinds.triads')!.stage).toBe(4);
    expect(lessonsOpening('triad.mm').map((l) => l.id)).toEqual(['lesson.triads']);
    expect(lessonsOpening('triad.broken').map((l) => l.id)).toEqual(['lesson.inversions']);
  });
});

describe('arpeggios (docs/06-research.md, section 4)', () => {
  const line = (id: string, key: string, hand: 'L' | 'R') => ex(id, key, hand).steps.map((s) => s.expect[0]);
  it('breaks the key\'s triad up and down an octave, fingered as published', () => {
    const c = line('arp.major', 'C', 'R');
    expect(c.map((n) => n.midi)).toEqual([60, 64, 67, 72, 67, 64, 60]);
    expect(c.map((n) => n.finger).join('')).toBe('1235321');
    expect(fingers('arp.major', 'C', 'L').replace(/ /g, '')).toBe('5421245');
    expect(labels('arp.major', 'Db', 'R')).toBe('D♭ F A♭ D♭ A♭ F D♭');
    expect(fingers('arp.major', 'Db', 'R').replace(/ /g, '')).toBe('2124212');
    expect(ex('arp.major', 'D', 'R').title).toBe('D major arpeggio');
    expect(ex('arp.major', 'C', 'B').steps[0].expect.map((n) => `${n.hand}${n.finger}`)).toEqual(['L5', 'R1']);
  });

  it('plays minor in the parallel minor, spelled in its key', () => {
    expect(labels('arp.minor', 'A', 'R')).toBe('A C E A E C A');
    expect(labels('arp.minor', 'Db', 'R')).toBe('C♯ E G♯ C♯ G♯ E C♯');    // the easier spelling, as minor drills use
    expect(ex('arp.minor', 'A', 'R').title).toBe('A minor arpeggio');
  });

  it('goes two octaves where a two-octave scale starts, the middle root taking the pattern\'s finger', () => {
    const c = line('arp2.major', 'C', 'R'), cl = line('arp2.major', 'C', 'L');
    expect(c.slice(0, 7).map((n) => n.midi)).toEqual([60, 64, 67, 72, 76, 79, 84]);
    expect(c.map((n) => n.finger).join('')).toBe('1231235321321');
    expect(cl[0].midi).toBe(36);
    expect(cl.slice(0, 7).map((n) => n.finger).join('')).toBe('5421421');
    expect(fingers('arp2.minor', 'Bb', 'R').replace(/ /g, '').slice(0, 7)).toBe('2312312');
    expect(ex('arp2.minor', 'Bb', 'R').title).toBe('B♭ minor arpeggio, two octaves');
  });

  it('follow the broken triads, minor after major, two octaves after the two-octave scale', () => {
    const first = (drill: string) => prerequisites({ drill, key: 'C', hand: 'R' }).map((p) => p.drill);
    expect(first('arp.major')).toContain('triad.broken');
    expect(drillById('arp.minor')!.requires).toEqual(['arp.major', 'triad.mm']);
    expect(drillById('arp2.major')!.requires).toEqual(['arp.major', 'scale2.updown']);
  });
});

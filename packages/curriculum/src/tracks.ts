import { CURRICULUM } from './unlock';
import { type DrillTemplate, type Recipe } from './recipes';

/**
 * Tracks: the skill tree's columns, drawn over the stages (docs/09-tracks.md). Each drill is in exactly one. Content
 * data: titles and blurbs are what the tree shows.
 */
export type TrackId = 'technique' | 'reading' | 'listening' | 'rhythm' | 'theory' | 'touch';

export interface Track {
  id: TrackId;
  title: string;
  blurb: string;
}

export const TRACKS: Track[] = [
  { id: 'technique', title: 'Technique', blurb: 'Hand shapes, fingering, and both hands at once.' },
  { id: 'theory', title: 'Theory', blurb: 'How music is built: intervals, chords and keys, read about, then played.' },
  { id: 'reading', title: 'Reading', blurb: 'Playing from the staff.' },
  { id: 'listening', title: 'Listening', blurb: 'Hearing and naming what is played, and playing it back.' },
  { id: 'rhythm', title: 'Rhythm', blurb: 'Note lengths, the beat, and counting.' },
  { id: 'touch', title: 'Touch', blurb: 'How notes are played: loud and soft, smooth and short.' },
];

/** The track each recipe kind is in, unless the drill says otherwise. A drill played with touch marks is in Touch. */
const BY_KIND: Record<Recipe['kind'], TrackId | null> = {
  fingerNumbers: 'technique', findNotes: 'technique', octaves: 'technique', fiveFinger: 'technique', scale: 'technique',
  bassLine: 'technique', bassAndTones: 'technique',
  arpeggio: 'technique', triadInversions: 'theory', brokenTriad: 'theory', chordKinds: 'theory', diatonic: 'theory', progression: 'theory',
  hearQuality: 'listening', playBack: 'listening', hearChords: 'listening', hearInterval: 'listening', hearChordQuality: 'listening',
  clapBack: 'rhythm',
  hearTouch: 'touch',
  sightRead: 'reading',
  piece: null,
};

/** A drill's track: its own `track`, else Touch for a touch drill, else its recipe's. Null for a piece's drill. */
export const trackOf = (d: DrillTemplate): TrackId | null => d.track ?? (d.touch ? 'touch' : BY_KIND[d.recipe.kind]);

/** The drills of a track, in curriculum order. */
export const trackDrills = (id: TrackId): DrillTemplate[] => CURRICULUM.filter((d) => trackOf(d) === id);

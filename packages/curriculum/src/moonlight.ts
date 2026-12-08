/**
 * Beethoven's "Moonlight" Sonata, first movement, as written. Its notes are adapted from the Mutopia Project's
 * edition (piece 276, https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276), typeset by Stewart Holmes from
 * the Berners edition of 1908 (edited by A. Winterberger) and licensed under Creative Commons Attribution-ShareAlike
 * 2.5 (https://creativecommons.org/licenses/by-sa/2.5/). This file, as adapted, is shared under the same licence.
 * What was changed is in the piece's `changes`; fingers the edition does not give were added. It is kept in a file of
 * its own, the one piece under that licence (by the owner's leave), so the rest of the catalogue stays public domain
 * or CC BY.
 */
import type { Piece } from './pieces';

export const MOONLIGHT: Piece = {
  id: 'moonlight-1', title: 'Moonlight Sonata, first movement, as written', composer: 'Ludwig van Beethoven', stage: 8, key: 'C#', mode: 'minor', time: '2/2', bpm: 54,
  parts: {
    R: {
      thumb: 'G#3',
      // Two jobs in one hand: the triplets all through, and the tune over them in two voices (under them, in the
      // bass clef, in bars 37 to 41 and 63 to 65).
      notes:
          'G#3:8t-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 |'   // 1
          + ' G#3-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 G#3-1 C#4-3 E4-5 |'
          + ' A3-1 C#4-2 E4-4 A3-1 C#4-2 E4-4 A3-1 D4-3 F#4-5 A3-1 D4-3 F#4-5 |'
          + ' G#3-1 B#3-2 F#4-5 G#3-1 C#4-3 E4-5 G#3-1 C#4-4 D#4-5 F#3-1 B#3-3 D#4-5 |'
          + ' << r:2 r:4 G#4:8.-5\\p G#4:16-5 // E3:8t-1 G#3-2 C#4-4 G#3-1 C#4-3 E4-4 G#3-1 C#4-2 E4-3 G#3-1 C#4-2 E4-3 >> |'   // 5
          + ' << G#4:2.-5 G#4:8.-5 G#4:16-5 // G#3:8t-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 >> |'
          + ' << G#4:2-5 A4-5 // G#3:8t-1 C#4-2 E4-3 G#3-1 C#4-2 E4-3 A3-1 C#4-2 F#4-4 A3-1 C#4-2 F#4-4 >> |'
          + ' << G#4:2-4 F#4:4-4 B4-5 // G#3:8t-1 B3-2 E4-3 G#3-1 B3-2 E4-3 A3-1 B3-2 D#4-3 A3-1 B3-2 D#4-3 >> |'
          + ' << E4:8-3 r:8 r:4 r:2 // G#3:8t-1 B3-2 E4-4 G#3-1 B3-2 E4-4 G#3-1 B3-2 E4-4 G#3-1 B3-2 E4-4 >> |'   // 9
          + ' << r:2 r:4 G4:8.-5 G4:16-5 // G3:8t-1 B3-2 E4-5 G3-1 B3-2 E4-5 G3-1 B3-2 E4-4 G3-1 B3-2 E4-4 >> |'
          + ' << G4:2.-5 G4:8.-5 G4:16-5 // G3:8t-1 B3-2 F4-4 G3-1 B3-2 F4-4 G3-1 B3-2 F4-4 G3-1 B3-2 F4-4 >> |'
          + ' << G4:2.-5 F#4:4-4 // G3:8t-1 C4-3 E4-4 G3-1 B3-2 E4-4 G3-1 C#4-2 E4-3 F#3-1 C#4-2 E4-3 >> |'
          + ' << F#4:2-5 G4:4-5 E4-4 // F#3:8t-1 B3-3 D4-4 F#3-1 B3-3 D4-4 G3-1 B3-2 C#4-4 E3-1 B3-2 C#4-3 >> |'   // 13
          + ' << F#4:2-5 F#4-5 // F#3:8t-1 B3-3 D4-4 F#3-1 B3-3 D4-4 F#3-1 A#3-2 C#4-3 F#3-1 A#3-2 C#4-3 >> |'
          + ' << B3:4-1 r r B4-5 // B3:8t-1 D4-2 F#4-4 B3-1 D4-2 F#4-4 B3-1 D#4-2 F#4-4 B3-1 D#4-2 F#4-4 >> |'
          + ' << C5:2.-5 A#4:4-4 // B3:8t-1 E4-3 G4-4 B3-1 E4-3 G4-4 B3-1 E4-3 G4-4 B3-1 E4-2 G4-3 >> |'
          + ' << B4:2.-5 B4:4-5 // B3:8t-1 D#4-2 F#4-4 B3-1 D#4-2 F#4-4 B3-1 D#4-2 F#4-4 B3-1 D#4-2 F#4-4 >> |'   // 17
          + ' << C5:2.-5 A#4:4-4 // B3:8t-1 E4-2 G4-3 B3-1 E4-2 G4-3 B3-1 E4-2 G4-3 B3-1 E4-2 G4-3 >> |'
          + ' << B4:2-5 B4-5 // B3:8t-1 D#4-2 F#4-4 B3-1 D#4-2 F#4-4 B3-1 D4-2 E#4-4 B3-1 D4-2 E#4-4 >> |'
          + ' << B4:2-5 A4-4 // B3:8t-1 C#4-2 G#4-4 B3-1 C#4-2 G#4-4 A3-1 C#4-2 F#4-3 A3-1 C#4-2 F#4-3 >> |'
          + ' << G4:2-4 F#4-4 // G3:8t-1 B3-2 D4-3 G3-1 B3-2 D4-3 F#3-1 A3-2 D#4-3 F#3-1 A3-2 D#4-3 >> |'   // 21
          + ' << C#4:2-5 C#4:4-5 C#4-5 // C#3:8t-1 F#3-2 A3-4 C#3-1 F#3-2 A3-4 C#3-1 F#3-2 G#3-3 C#3-1 E#3-2 G#3-4 >> |'
          + ' << F#3:4-1 r r C#5:8.-5 C#5:16-5 // F#3:8t-1 A3-2 C#4-4 A3-1 C#4-2 F#4-4 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 >> |'
          + ' << C#5:2.-5 C#5:8.-5 C#5:16-5 // C#4:8t-1 G#4-3 B4-4 C#4-1 G#4-3 B4-4 C#4-1 G#4-3 B4-4 C#4-1 G#4-3 B4-4 >> |'
          + ' << C#5:2-5 B#4:4-4 C#5-4 // C#4:8t-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 B#3-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 >> |'   // 25
          + ' << D#5:2.-5 D#5:4-5 // D#4:8t-1 F#4-2 G#4-4 D#4-1 F#4-2 G#4-4 D#4-1 F#4-2 G#4-4 D#4-1 F#4-2 G#4-1 >> |'
          + ' << E5:2-5 D#5:4-4 C#5-5 // E4:8t-1 G#4-2 C#5-4 E4-1 G#4-2 C#5-3 D#4-1 F#4-2 A4-3 C#4-1 E4-2 A#4-4 >> |'
          + ' << r:4 G#4-4\\p A4-5 F#4-3 // B#4:8t-5 B#3-1 D#4-2 G#4-4 B#3-1 D#4-2 A4-5 B#3-1 D#4-2 F#4-3 B#3-1 D#4-2 >> |'
          + ' << r:4 G#3-2 A3-1 F#3-2 // r:8t B#3-4 D#4-5 G#3-2 B#3-4 D#4-5 A3-1 B#3-2 D#4-4 F#3-2 B#3-3 D#4-5 >> |'   // 29
          + ' << r:4 C#5-4 E5-5 C#5-4 // E3:8t-1 E4-1 G#4-5 C#5-4 E4-1 G#4-2 E5-5 E4-1 G#4-2 C#5-4 E4-1 G#4-2 >> |'
          + ' << r:4 C#4-4 E4-5 C#4-4 // r:8t E3-1 G#3-3 C#4-4 E3-1 G#3-2 E4-5 E3-1 G#3-2 C#4-4 E3-1 G#3-2 >> |'
          + ' D#3:8t-1 A3-3 F#3-2 B#3-5 A3-1 D#4-4 B#3-1 F#4-3 D#4-2 A4-2 F#4-1 B#4-5 |'
          + ' E3-1 C#4-4 G#3-2 E4-5 C#4-1 G#4-2 E4-1 C#5-4 G#4-2 E5-5 C#5-4 G#4-2 |'   // 33
          + ' C#4-1 F##4-3 E4-2 A#4-5 F##4-1 C#5-3 A#4-2 E5-4 C#5-2 F##5-5 E5-1 A#5-4 |'
          + ' F#4-1 B#4-3 A4-2 D#5-5 B#4-1 F#5-3 D#5-2 A5-4 F#5-3 B#5-5 A5-4 D#5-1 |'
          + ' B#5-2 F#5-1 A5-5 D#5-2 F#5-3 B#4-1 D#5-4 A4-1 B#4-5 F#4-2 A4-4 D#4-1 |'
          + ' << r:4 r A3:8t-4 D#3:4t-1 C#3:4-2 // F#4:8t-4 B#3-1 D#4-4 \\clef bass A3-1 B#3-5 F#3-2 A3-4 D#3-1 F#3-4 C#3-2 F#3-4 A3-5 >> |'   // 37
          + ' << B#2:2-1 D#3:4-2 C#3-1 // B#2:8t-1 F#3-3 G#3-4 A3-5 G#3-4 F#3-3 D#3-2 F#3-3 A3-5 C#3-1 F#3-3 A3-5 >> |'
          + ' << B#2:2-1 D3:4-2 C#3-2 // B#2:8t-1 F#3-3 G#3-4 A3-5 G#3-4 F#3-3 D3-2 F#3-3 A3-5 C#3-2 F#3-4 A3-5 >> |'
          + ' << B#2:2-1 r // B#2:8t-1 F#3-3 G#3-4 A3-5 G#3-4 F#3-3 C#3-1 E3-2 C#4-5 C#3-1 E3-2 C#4-5 >> |'
          + ' D#3:8t-1 A3-4 C#4-5 D#3-1 A3-4 C#4-5 D#3-1 G#3-3 B#3-5 D#3-1 F#3-2 B#3-5 |'   // 41
          + ' << r:4 r r G#4:8.-5\\p G#4:16-5 // E3:8t-1 G#3-2 C#4-4 \\clef treble G#3-2 C#4-4 E4-5 G#3-1 C#4-4 E4-5 G#3-1 C#4-3 E4-4 >> |'
          + ' << G#4:2.-5 G#4:8.-5 G#4:16-5 // G#3:8t-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 G#3-1 D#4-3 F#4-4 >> |'
          + ' << G#4:2-5 A4-5 // G#3:8t-1 C#4-3 E4-4 G#3-1 C#4-2 E4-3 A3-1 C#4-2 F#4-4 A3-1 C#4-2 F#4-4 >> |'
          + ' << G#4:2-4 F#4:4-4 B4-5 // G#3:8t-1 B3-2 E4-3 G#3-1 B3-2 E4-3 A3-1 B3-2 D#4-3 A3-1 B3-2 D#4-3 >> |'   // 45
          + ' << E4:8-3 r:8 r:4 r B4:8.-5 B4:16-5 // G#3:8t-1 B3-2 E4-3 B3-1 E4-3 G#4-4 B3-1 E4-3 G#4-4 B3-1 E4-3 G#4-4 >> |'
          + ' << B4:2.-5 B4:8.-5 B4:16-5 // B3:8t-1 F#4-3 A4-4 B3-1 F#4-3 A4-4 B3-1 F#4-3 A4-4 B3-1 F#4-3 A4-4 >> |'
          + ' << B4:2-5 B#4:4-5 C#5-4 // B3:8t-1 E4-3 G#4-4 B3-1 E4-2 G#4-3 B#3-1 F#4-3 G#4-4 C#4-1 E4-1 G#4-2 >> |'
          + ' << D#5:2-5 E5-5 // D#4:8t-1 F#4-2 G#4-3 D#4-1 F#4-2 G#4-3 E4-1 G#4-2 C#5-4 E4-1 G#4-2 C#5-3 >> |'   // 49
          + ' << D5:2-4 B#4-4 // D4:8t-1 F#4-2 A4-3 D4-1 F#4-2 A4-3 B#3-1 F#4-2 G#4-3 B#3-1 F#4-2 G#4-3 >> |'
          + ' << C#5:2.-5 C#5:4-5 // C#4:8t-1 E4-2 G#4-3 C#4-1 E4-2 G#4-3 C#4-1 E#4-2 G#4-4 C#4-1 E#4-2 G#4-4 >> |'
          + ' << D5:2.-5 B#4:4-4 // C#4:8t-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 >> |'
          + ' << C#5:2.-5 C#5:4-5 // C#4:8t-1 E#4-2 G#4-4 C#4-1 E#4-2 G#4-4 C#4-1 E#4-2 G#4-4 C#4-1 E#4-2 G#4-4 >> |'   // 53
          + ' << D5:2.-5 B#4:4-4 // C#4:8t-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 >> |'
          + ' << C#5:2-5 C#5-5 // C#4:8t-1 E#4-2 G#4-4 C#4-1 E#4-2 G#4-4 C#4-1 F#4-2 A4-3 C#4-1 F#4-2 A4-3 >> |'
          + ' << B4:2.-5 B4:4-5 // B3:8t-1 F#4-3 A4-4 B3-1 F#4-3 A4-4 B3-1 F#4-3 A4-4 B3-1 E4-2 G#4-3 >> |'
          + ' << A4:4-4 A4-5 G#4-4 G#4-5 // A3:8t-1 E4-2 G#4-3 A3-1 D#4-2 F#4-3 G#3-1 D#4-2 F#4-3 G#3-1 C#4-2 E4-3 >> |'   // 57
          + ' << F#4:2-4 G#4:4-5 A4-5 // F#3:8t-1 C#4-2 D#4-3 F#3-1 C#4-2 D#4-3 G#3-1 C#4-3 D#4-4 A3-1 C#4-2 D#4-3 >> |'
          + ' << G#4:2-5\\p G#4-5 // G#3:8t-1 C#4-2 E4-3 G#3-1 C#4-2 E4-4 F#3-1 B#3-2 D#4-3 F#3-1 B#3-2 D#4-4 >> |'
          + ' << C#4:8-3 r:8 r:4 r:2 // E3:8t-1 G#3-2 C#4-4 G#3-2 C#4-4 E4-5 G#3-2 C#4-4 E4-5 G#3-2 C#4-4 E4-5 >> |'
          + ' G#3:8t-2 D#4-4 F#4-5 G#3-2 D#4-4 F#4-5 G#3-2 D#4-4 F#4-5 G#3-2 D#4-4 F#4-5 |'   // 61
          + ' G#3-1 E4-4 C#4-2 G#4-5 E4-1 C#5-4 G#4-1 E5-4 C#5-2 G#5-5 E5-2 C#5-1 |'
          + ' << r:2 r:4 B#3-5 // B#4:8t-1 D#5-3 A4-1 B#4-5 F#4-2 A4-4 \\clef bass D#4-1 F#4-3 A3-1~ A3-4 G#3-3 F#3-2 >> |'
          + ' <E3-1 C#4-4>:8t \\clef treble E4-5 C#4-1 G#4-3 E4-2 C#5-5 G#4-1 E5-4 C#5-2 G#5-5 E5-4 C#5-2 |'
          + ' << r:2 r:4 B#3-5 // B#4:8t-1 D#5-3 A4-1 B#4-5 F#4-3 A4-4 \\clef bass D#4-2 F#4-3 A3-1~ A3-4 G#3-3 F#3-2 >> |'   // 65
          + ' <E3-1 C#4-4>:8t G#3-2 C#4-4 E4-4 C#4-2 G#3-1 r E3-1 G#3-3 C#4-4 G#3-2 E3-1 |'
          + ' << r:2 r | r <E3-1 G#3-2 C#4-5>\\p | <E3-1 G#3-2 C#4-5>:1 // r:8t C#3-1 E3-3 G#3-4 E3-2 C#3-1 r:2 | r:1 | r >> |',
    },
    L: {
      thumb: 'C#3',
      notes:
          '<C#2-5 C#3-1>:1 | <B1-5 B2-1> | <A1-5 A2-1>:2 <F#1-5 F#2-1> | <G#1-4 G#2-1> <G#1-5 G#2-1> |'   // 1
          + ' <C#2-5 G#2-2 C#3-1>:1 | <B#1-5 G#2-2 B#2-1> | <C#2-4 C#3-1>:2 <F#1-5 F#2-1> | <B1-4 B2-1> <B1-5 B2-1> |'   // 5
          + ' <E2-3 E3-1>:1 | <E2-4 E3-1> | <D2-5 D3-1> | <C2-5 C3-1>:4 <B1-5 B2-1> <A#1-4 A#2-1>:2 |'   // 9
          + ' <B1-5 B2-1> E2:4-3 G2-2 | F#2:2-3 <F#1-5 F#2-1> | <B1-3 B2-1>:1~ | <B1-5 B2-1>:4 <E2-3 E3-1> <G2-4 G3-1> <E2-5 E3-1> |'   // 13
          + ' <B1-5 B2-1>:1~ | <B1-5 B2-1>:4 <E2-5 E3-1> <G2-5 G3-1> <E2-5 E3-1> | <B1-5 B2-1>:2 <G#1-5 G#2-1> | <E#1-5 E#2-1> <F#1-4 F#2-1> |'   // 17
          + ' <B1-4 B2-1> <B#1-4 B#2-1> | C#2-1 C#2-2 | <F#1-5 C#2-2 F#2-1>:1 | <E#2-5 C#3-2 E#3-1> |'   // 21
          + ' <F#2-4 F#3-1>:2 <D#2-5 D#3-1>:4 <C#2-5 C#3-1> | <B#1-5 G#2-2 B#2-1>:2. <B#1-5 G#2-2 B#2-1>:4 | <C#2-4 G#2-2 C#3-1>:2 <F#1-5 F#2-1>:4 <F##1-5 F##2-1> | <G#1-4 G#2-1>:1 |'   // 25
          + ' <G#1-5 G#2-1> | <G#1-5 G#2-1> | <G#1-5 G#2-1> | <G#1-5 G#2-1> |'   // 29
          + ' <G#1-5 G#2-1> | <G#1-5 G#2-1> | <G#1-5 G#2-1>~ | <G#1-5 G#2-1>~ |'   // 33
          + ' <G#1-5 G#2-1> | <G#1-5 G#2-1> | <G#1-5 G#2-1> | <G#1-5 G#2-1>:2 <A1-4 A2-1> |'   // 37
          + ' <F#1-5 F#2-1> <G#1-4 G#2-1> | <C#2-5 G#2-2 C#3-1>:1 | <B#1-5 G#2-2 B#2-1> | <C#2-5 C#3-1>:2 <F#1-5 F#2-1> |'   // 41
          + ' <B1-3 B2-1> <B1-5 B2-1> | <E2-3 E3-1>:1 | <D#2-4 D#3-1> | <E2-5 E3-1>:2 <D#2-4 D#3-1>:4 <C#2-5 C#3-1> |'   // 45
          + ' <B#1-5 G#2-2 B#2-1>:2 <C#2-4 G#2-2 C#3-1> | <F#1-5 F#2-1> <G#1-4 G#2-1> | <C#2-5 C#3-1>:1~ | <C#2-5 C#3-1>:4 <F#2-3 F#3-1> <A2-4 A3-1> <F#2-5 F#3-1> |'   // 49
          + ' <C#2-5 C#3-1>:1~ | <C#2-5 C#3-1>:4 <F#2-5 F#3-1> <A2-4 A3-1> <F#2-5 F#3-1> | <C#2-5 C#3-1>:2 <F#1-5 F#2-1> | <D#2-3 D#3-1>:2. <E2-3 E3-1>:4 |'   // 53
          + ' <C#2-5 C#3-1> <D#2-4 D#3-1> <B#1-5 B#2-1> <C#2-4 C#3-1> | <A1-5 A2-1>:2 <G#1-5 G#2-1>:4 <F#1-5 F#2-1> | <G#1-5 G#2-1>:2 <G#1-5 G#2-1> | << G#2:2.-1 G#2:8.-1 G#2:16-2 // C#2:1-5 >> |'   // 57
          + ' << G#2:2.-1 G#2:8.-1 G#2:16-2 // B#1:1-5 >> | << G#2:2.-1 G#2:8.-1 G#2:16-2 // C#2:1-3 >> | << G#2:2.-1 G#2:8.-1 G#2:16-2 // G#1:1-5 >> | << G#2:2.-1 G#2:8.-1 G#2:16-2 // C#2:1-4 >> |'   // 61
          + ' << G#2:2.-1 G#2:8.-1 G#2:16-2 // G#1:1-5 >> | << G#2:2-1 C#3-1 | G#2-2 G#2:8t-2 C#3-1 G#2-2 E2-4 G#2-2 E2-4 // C#2:1-5~ | C#2-5 >> | C#2:2-5\\p <C#2-5 G#2-2 C#3-1> | <C#2-5 G#2-2 C#3-1>:1 |'   // 65,
    },
  },
  // On 49 keys (C2 to C6) the left hand leaves out its notes below C2: the octaves' low notes, and bars 63 and 65's
  // low G sharp. Moving them up an octave instead would take the left hand into the right hand's triplets.
  smaller: {
    L: {
      2: 'B2-1',
      3: 'A2:2-1 F#2-1',
      4: 'G#2-1 G#2-1',
      7: '<C#2-4 C#3-1>:2 F#2-1',
      8: 'B2-1 B2-1',
      12: '<C2-5 C3-1>:4 B2-1 A#2:2-1',
      13: 'B2-1 E2:4-3 G2-2',
      14: 'F#2:2-3 F#2-1',
      15: 'B2:1-1~',
      16: 'B2:4-1 <E2-3 E3-1> <G2-4 G3-1> <E2-5 E3-1>',
      17: 'B2:1-1~',
      18: 'B2:4-1 <E2-5 E3-1> <G2-5 G3-1> <E2-5 E3-1>',
      19: 'B2:2-1 G#2-1',
      20: 'E#2-1 F#2-1',
      21: 'B2-1 <B#1-4 B#2-1>',
      23: '<C#2-2 F#2-1>:1',
      27: '<C#2-4 G#2-2 C#3-1>:2 F#2:4-1 F##2-1',
      28: 'G#2:1-1',
      29: 'G#2-1',
      30: 'G#2-1',
      31: 'G#2-1',
      32: 'G#2-1',
      33: 'G#2-1',
      34: 'G#2-1',
      35: 'G#2-1~',
      36: 'G#2-1~',
      37: 'G#2-1',
      38: 'G#2-1',
      39: 'G#2-1',
      40: 'G#2:2-1 A2-1',
      41: 'F#2-1 G#2-1',
      44: '<C#2-5 C#3-1>:2 F#2-1',
      45: 'B2-1 B2-1',
      50: 'F#2-1 G#2-1',
      55: '<C#2-5 C#3-1>:2 F#2-1',
      58: 'A2:2-1 G#2:4-1 F#2-1',
      59: 'G#2:2-1 G#2-1',
      63: 'G#2:2.-1 G#2:8.-1 G#2:16-2',
      65: 'G#2:2.-1 G#2:8.-1 G#2:16-2',
    },
  },
  together: true, uses: ['triad.broken', 'arp.minor', 'touch.pedal'],
  source: {
    from: 'Beethoven, Piano Sonata No. 14 in C sharp minor, op. 27 no. 2 (1801), first movement, from the Berners edition of 1908, edited by A. Winterberger, as typeset for the Mutopia Project by Stewart Holmes',
    url: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=276', licence: 'CC BY-SA 2.5', credit: 'Stewart Holmes',
  },
  about: 'Marked "Adagio sostenuto", and to be played "very delicately and senza sordini": with the dampers off the strings, that is, the sustain pedal down. The right hand has two jobs. Its triplets ripple on through every beat, soft and even; over them it holds the slow tune, which must sing out a little above them. In the middle the triplets climb and fall across the keyboard, and the tune sinks under them into the bass clef. The left hand moves slowly in octaves underneath. Keep the pedal down, and change it as the harmony changes, at each new bass note.',
  changes: [
    'The top D sharp, the last note of bar 35, is played an octave lower, so the piece fits 61 keys.',
    'The pp marks are shown as p, the softest mark here, and the words cresc. and decresc. and the phrase marks are left out.',
    'The pause over the last chord is not shown.',
    'In bars 9, 46 and 60 the tune\'s first note is shown as an eighth, not a quarter: the triplets strike its key again before the quarter is out, and one key cannot be held and struck at once.',
    'In bar 8 the right hand\'s last B takes finger 2, as in the beat before; the edition\'s 1 looks like a misprint.',
    'Where the edition changes finger on a held note, one finger is shown: the first, or the second where the notes under the held one need the first.',
  ],
};

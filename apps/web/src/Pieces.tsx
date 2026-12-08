import type { ReactElement } from 'react';
import { type HandChoice, LICENCE_URLS, PIECES, type Piece, STAGES, drillById, ornamentText, pieceDrillId, pieceHands, skillOf, smallerText } from '@ppt/curriculum';
import { stagePassed } from '@ppt/gates';
import type { Mastery } from '@ppt/progress';
import { noteName, parseNote } from '@ppt/theory';
import { useProgressVersion } from './hooks';
import { progress } from './services';
import { useGateBook } from './useStageTest';

const HAND_NAME: Record<HandChoice, string> = { R: 'Right hand', L: 'Left hand', B: 'Hands together' };
/** A piece is learned, not solid: played cleanly at its marked tempo on two days. */
const STATE: Record<Mastery, string> = { new: 'new', learning: 'learning', solid: 'learned', stale: 'learned, not played lately' };

/** "D major", "A minor". */
const keyText = (p: Piece): string => `${noteName(parseNote(p.key))} ${p.mode}`;

/**
 * Pieces: real music, opened as a reward each time a stage's test is passed (and kept open after). Each opens in
 * Practice like a drill, one hand or both; locked ones are listed so the player can see what is coming.
 */
export function Pieces({ onOpen }: { onOpen: (skill: string) => void }): ReactElement {
  useProgressVersion();
  const book = useGateBook(), now = Date.now();
  const stages = STAGES.filter((s) => PIECES.some((p) => p.stage === s.n));
  return (
    <main id="main" className="pieces">
      <section className="card">
        <h2>Pieces</h2>
        <p className="muted">
          Real music to learn, opened each time you pass a stage test. Learn each hand alone, then together; start slowly,
          and work up to the tempo marked. A piece counts as learned once you play it cleanly in Tempo mode at that tempo on
          two different days. Pieces are yours to play when you like: they are never part of a session or a test.
        </p>
      </section>
      {stages.map((s) => {
        const open = stagePassed(s.n, book);
        return (
          <section key={s.n} className="card" aria-labelledby={`pieces-${s.n}`}>
            <h3 id={`pieces-${s.n}`}>After stage {s.n}: {s.title}</h3>
            {open ? null : <p className="muted">Opens when you pass the stage {s.n} test.</p>}
            <ul className="piece-list">
              {PIECES.filter((p) => p.stage === s.n).map((p) => <PieceRow key={p.id} piece={p} open={open} onOpen={onOpen} now={now} />)}
            </ul>
          </section>
        );
      })}
      <section className="card" aria-labelledby="pieces-credits">
        <h3 id="pieces-credits">Sources and credits</h3>
        <ul className="credits">
          {PIECES.map((p) => (
            <li key={p.id}>
              <b>{p.title}</b>: {p.source.from}{p.source.url ? <> (<a href={p.source.url} target="_blank" rel="noreferrer">source</a>)</> : null}.
              {' '}{LICENCE_URLS[p.source.licence] ? <a href={LICENCE_URLS[p.source.licence]} target="_blank" rel="noreferrer">{p.source.licence}</a> : p.source.licence}
              {p.source.credit ? `, ${p.source.credit}` : ''}.
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function PieceRow({ piece: p, open, onOpen, now }: { piece: Piece; open: boolean; onOpen: (skill: string) => void; now: number }): ReactElement {
  const uses = p.uses.map((u) => drillById(u)?.title).filter(Boolean);
  // What is played otherwise than the edition (as the piece says, and on a keyboard too small for it as written), and
  // its ornaments, shown but not checked.
  const smaller = smallerText(p), ornaments = ornamentText(p);
  const changes = [...(ornaments ? [ornaments] : []), ...(p.changes ?? []), ...(smaller ? [smaller] : [])];
  return (
    <li className={`piece${open ? '' : ' locked'}`}>
      <div className="piece-title"><b>{p.title}</b> <span className="muted">{p.composer}{p.arranged ? `, ${p.arranged}` : ''}</span></div>
      <div className="piece-facts muted">{keyText(p)} · {p.time} · {p.bpm} bpm{uses.length ? ` · uses: ${uses.join(', ')}` : ''}</div>
      {open && p.about ? <p className="piece-about">{p.about}</p> : null}
      {open && changes.length ? (
        <details className="piece-changes">
          <summary>How it is played here, against the edition</summary>
          <ul>{changes.map((c) => <li key={c}>{c}</li>)}</ul>
        </details>
      ) : null}
      {open ? (
        <div className="piece-hands" role="group" aria-label={`Practise ${p.title}`}>
          {pieceHands(p).map((h) => {
            const skill = skillOf({ drill: pieceDrillId(p.id), key: p.key, hand: h }), m = progress.mastery(skill, now);
            return (
              <button key={h} className="btn" aria-label={`${HAND_NAME[h]}, ${STATE[m]}`} title={STATE[m]} onClick={() => onOpen(skill)}>
                <span className={`mastery ${m}`} aria-hidden="true" />{HAND_NAME[h]}
              </button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

import type { ReactElement } from 'react';

/**
 * The buttons after a drill played in a session: on to the next drill, or after the last one, keep going with more
 * drills or finish. A session has no set length: it lasts as long as the player keeps going.
 */
export function SessionNext({ upNext, onNext, onKeepGoing }: { upNext: string | null; onNext: () => void; onKeepGoing: () => void }): ReactElement {
  return upNext
    ? <button className="btn primary" onClick={onNext}>Next: {upNext}</button>
    : (
      <>
        <button className="btn primary" onClick={onKeepGoing} title="More drills: what you have not played yet in this session">Keep going</button>
        <button className="btn" onClick={onNext}>Finish session</button>
      </>
    );
}

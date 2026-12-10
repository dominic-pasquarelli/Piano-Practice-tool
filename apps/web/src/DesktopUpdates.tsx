import { type ReactElement, useState } from 'react';
import { UpdateBanner, type UpdateState, updateText } from '@ppt/ui';
import { desktop, runUpdateAction } from './desktop';

const LABELS = { restart: 'Restart to update', download: 'Open the download page', check: 'Check for updates' } as const;

/** The bar under the header when a new version is ready (or out, on a Mac). Later hides it until the app restarts. */
export function UpdateBar({ update }: { update: UpdateState | null }): ReactElement | null {
  const [later, setLater] = useState<string | null>(null);   // the version put off
  const words = update ? updateText(update) : null;
  if (!words?.banner || (words.action !== 'restart' && words.action !== 'download') || update?.version === later) return null;
  const action = words.action;
  return <UpdateBanner text={words.banner} action={action} onAction={() => runUpdateAction(action)} onLater={() => setLater(update?.version ?? null)} />;
}

/** Settings card in the desktop app: the version running, where updates stand, and the one thing to do about it. */
export function AppVersion({ update }: { update: UpdateState | null }): ReactElement | null {
  if (!update || !desktop) return null;
  const words = updateText(update);
  const action = words.action;
  return (
    <section className="card" aria-labelledby="set-version">
      <h2 id="set-version" className="eyebrow">App version</h2>
      <p>Piano Practice Tool {update.current}</p>
      <p className="hint" aria-live="polite">{words.status}</p>
      {action ? <button className={`btn${action === 'check' ? '' : ' primary'}`} onClick={() => runUpdateAction(action)}>{LABELS[action]}</button> : null}
    </section>
  );
}

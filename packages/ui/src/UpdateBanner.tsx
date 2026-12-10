import type { ReactElement } from 'react';

export interface UpdateBannerProps {
  text: string;
  /** 'restart' installs a downloaded update; 'download' opens its release page. */
  action: 'restart' | 'download';
  onAction: () => void;
  onLater: () => void;
}

/** A slim bar under the header: a new version is ready (or out), with its button and Later. Driven by props only. */
export function UpdateBanner({ text, action, onAction, onLater }: UpdateBannerProps): ReactElement {
  return (
    <div className="update-banner" role="status">
      <span>{text}</span>
      <button className="btn primary" onClick={onAction}>{action === 'restart' ? 'Restart now' : 'Download'}</button>
      <button className="btn" onClick={onLater}>Later</button>
    </div>
  );
}

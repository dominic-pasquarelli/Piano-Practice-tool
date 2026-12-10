import { useEffect, useState } from 'react';
import type { UpdateState } from '@ppt/ui';

/** What the desktop shell's preload gives the page (apps/desktop/preload.cjs). Missing in a browser. */
export interface DesktopBridge {
  getUpdate(): Promise<UpdateState>;
  onUpdate(listener: (state: UpdateState) => void): () => void;
  checkForUpdates(): Promise<UpdateState>;
  restartToUpdate(): Promise<void>;
  openRelease(): Promise<void>;
}

/** The desktop shell, or null in a browser. */
export const desktop: DesktopBridge | null = (typeof window !== 'undefined' && (window as unknown as { desktop?: DesktopBridge }).desktop) || null;

/** The desktop app's update state as it changes; null in a browser. */
export function useDesktopUpdate(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null);
  useEffect(() => {
    if (!desktop) return;
    let live = true;
    void desktop.getUpdate().then((s) => { if (live) setState(s); });
    const off = desktop.onUpdate(setState);
    return () => { live = false; off(); };
  }, []);
  return state;
}

/** Do what updateText's `action` names: restart into the update, open its download page, or look for one now. */
export function runUpdateAction(action: 'restart' | 'download' | 'check'): void {
  if (!desktop) return;
  void (action === 'restart' ? desktop.restartToUpdate() : action === 'download' ? desktop.openRelease() : desktop.checkForUpdates());
}

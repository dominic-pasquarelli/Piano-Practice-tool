/** The desktop app's update state, as its preload reports it (apps/desktop/updates.cjs). */
export interface UpdateState {
  state: 'idle' | 'off' | 'checking' | 'none' | 'downloading' | 'available' | 'ready' | 'error';
  /** The version running now. */
  current: string;
  /** The new version, once one is found. */
  version?: string;
  /** Download progress, 0 to 100. */
  percent?: number;
  message?: string;
  /** False on an unsigned Mac copy: a new version is downloaded and installed by hand. */
  canInstall: boolean;
}

export interface UpdateWords {
  /** One line on where updates stand. */
  status: string;
  /** What the player can do about it now. */
  action: 'restart' | 'download' | 'check' | null;
  /** Worth a banner across the app: a new version is ready, or out for a Mac copy. */
  banner: string | null;
}

/** Plain words for an update state. */
export function updateText(u: UpdateState): UpdateWords {
  const v = u.version ?? 'a new version';
  switch (u.state) {
    case 'off': return { status: 'Updates are looked for in the installed app.', action: null, banner: null };
    case 'idle': return { status: 'Updates have not been looked for yet.', action: 'check', banner: null };
    case 'checking': return { status: 'Looking for updates…', action: null, banner: null };
    case 'none': return { status: 'Up to date.', action: 'check', banner: null };
    case 'downloading': return { status: `Version ${v} is downloading${u.percent ? ` (${u.percent}%)` : ''}. It installs when you restart.`, action: null, banner: null };
    case 'ready': return { status: `Version ${v} is ready. Restart to update; your progress is kept.`, action: 'restart', banner: `Version ${v} is ready to install.` };
    case 'available': return {
      status: `Version ${v} is out. Download it from its release page and install it over this one; your progress is kept.`,
      action: 'download', banner: `Version ${v} is out.`,
    };
    case 'error': return { status: `Could not look for updates${u.message ? ` (${u.message})` : ''}. It tries again later.`, action: 'check', banner: null };
  }
}

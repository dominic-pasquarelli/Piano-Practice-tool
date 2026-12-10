import { describe, expect, it } from 'vitest';
import { type UpdateState, updateText } from './updateText';

const at = (s: Partial<UpdateState>): UpdateState => ({ state: 'idle', current: '0.1.0', canInstall: true, ...s });

describe('updateText', () => {
  it('offers a restart once an update is downloaded, with a banner', () => {
    expect(updateText(at({ state: 'ready', version: '0.2.0' }))).toEqual({
      status: 'Version 0.2.0 is ready. Restart to update; your progress is kept.', action: 'restart', banner: 'Version 0.2.0 is ready to install.',
    });
  });
  it('sends a Mac copy (which cannot install updates unsigned) to the release page', () => {
    const w = updateText(at({ state: 'available', version: '0.2.0', canInstall: false }));
    expect([w.action, w.banner]).toEqual(['download', 'Version 0.2.0 is out.']);
  });
  it('says how a download is going, with no banner yet', () => {
    expect(updateText(at({ state: 'downloading', version: '0.2.0', percent: 40 }))).toEqual({
      status: 'Version 0.2.0 is downloading (40%). It installs when you restart.', action: null, banner: null,
    });
  });
  it('keeps a failed check quiet: a line in Settings and a button to try again', () => {
    expect(updateText(at({ state: 'error', message: 'net::ERR_INTERNET_DISCONNECTED' }))).toEqual({
      status: 'Could not look for updates (net::ERR_INTERNET_DISCONNECTED). It tries again later.', action: 'check', banner: null,
    });
    expect(updateText(at({ state: 'none' })).status).toBe('Up to date.');
    expect(updateText(at({ state: 'off' })).action).toBeNull();
  });
});

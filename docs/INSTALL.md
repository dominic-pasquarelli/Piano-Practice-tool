# Installing Piano Practice Tool

Get the newest version from the **[releases page](https://github.com/dominic-pasquarelli/Piano-Practice-tool/releases/latest)**.
Under **Assets**, download the file for your computer:

| Computer | File |
| --- | --- |
| Windows 10 or 11 | `Piano-Practice-Tool-Setup-<version>.exe` |
| Mac (Apple Silicon or Intel), macOS 12 or later | `Piano-Practice-Tool-<version>-mac.dmg` |
| Linux (x64) | `Piano-Practice-Tool-<version>-linux.AppImage` |

The other files there (`latest.yml`, `.blockmap`, `.zip`) are for the app's own updates; you don't need them.

The app is not code-signed yet, so Windows and macOS ask you to confirm the first time you open it. The steps
below show you how. After that it opens like any other app.

## Windows

1. Download the `Setup` file. If your browser says it "isn't commonly downloaded", keep it
   (in Edge: **…** → **Keep** → **Show more** → **Keep anyway**).
2. Open it. If Windows says **Windows protected your PC**, click **More info**, then **Run anyway**.
3. That's all: it installs for your user account only (no administrator password), puts **Piano Practice Tool**
   on the desktop and in the Start menu, and opens the app.

**Updates install themselves.** The app looks for a new version when it starts and every six hours, and downloads
it in the background. When it is ready, a bar says **Version … is ready to install**: click **Restart now**, or
**Later** to have it install the next time you close the app.

**To uninstall:** Settings → Apps → Installed apps → Piano Practice Tool → Uninstall.

## Mac

1. Download the `.dmg` file and open it. Drag **Piano Practice Tool** into **Applications**.
2. Open it from Applications. macOS says it can't check the app ("Apple could not verify…"). Click **Done**
   (not *Move to Bin*).
3. Open **System Settings → Privacy & Security**, scroll down to **Security**, and click **Open Anyway** next to
   "Piano Practice Tool was blocked". Enter your password, then click **Open Anyway** once more.

You only do step 3 once for each version.

If macOS instead says the app **is damaged and can't be opened**, open Terminal and paste this line, then open the
app again:

```bash
xattr -dr com.apple.quarantine "/Applications/Piano Practice Tool.app"
```

**Updates need one manual step on a Mac.** macOS only lets signed apps replace themselves, so when a new version is
out the app shows a bar, **Version … is out**, with a **Download** button that opens its release page. Download
the new `.dmg` and drag the app into Applications again, choosing **Replace**. Then repeat step 3 above.

**To uninstall:** drag Piano Practice Tool from Applications to the Bin.

## Linux

Download the `.AppImage`, make it executable (`chmod +x Piano-Practice-Tool-*.AppImage`) and run it. Updates
install themselves as on Windows: the new version replaces the file when you restart the app.

## Your progress

Your progress and settings are saved on this computer, in the app's own folder. Updating, reinstalling or
uninstalling keeps them.

| Computer | Folder |
| --- | --- |
| Windows | `%APPDATA%\Piano Practice Tool` |
| Mac | `~/Library/Application Support/Piano Practice Tool` |
| Linux | `~/.config/Piano Practice Tool` |

To start again from nothing, close the app and delete that folder. To move to another computer, copy the folder
across before opening the app there. The browser version (`pnpm dev`) keeps its own, separate progress.

## Checking your version

**Settings → App version** shows the version you have and whether it is up to date, with a button to look for a
new one now. The app works without the internet; it only needs it to look for updates.

## Keyboard

Plug in the MIDI keyboard before or after opening the app; it should appear by itself. **Home → Get set up** walks you
through checking it, the sound and the timing.

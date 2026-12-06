# Hardware check

What the cloud build cannot test: MIDI from the Launchkey 49, the sound, latency and timing, and the desktop app.
About 20 minutes. **Just report what happens; don't fix anything.** For each step, note *worked*, *didn't* or *not
sure*, and anything odd. Screenshots help.

## Set up

Use **Chrome or Edge** (they have Web MIDI). Plug the Launchkey in before opening the page.

```bash
git fetch origin claude/affectionate-johnson-t7g8kf
```

```bash
git checkout claude/affectionate-johnson-t7g8kf
```

```bash
pnpm install
```

```bash
pnpm dev
```

Then open <http://localhost:5173>. If `pnpm` is missing, run `corepack enable` first.

## 1. Notes from the keyboard

1. **Settings → Keyboard input.** Does it say `Connected: …`? Copy the exact name it shows.
2. **Practice**, any drill. Press keys. Do the right on-screen keys light up? Play middle C: is it C4 on screen?
3. Play softly, then hard. Does the loudness follow?
4. Unplug the Launchkey and plug it back in. Does it come back by itself? (If not, does **Look for MIDI devices
   again** bring it back?)

## 2. Keyboard size and octave buttons

1. **Settings → Your keyboard → Find my keyboard.** Play the lowest key, then the highest. Does it find 49 keys?
2. Press the Launchkey's octave up and down buttons. Does the on-screen range follow? When a drill needs keys off
   the end, does the hint name the right button?

## 3. Buttons and pads

1. **Settings → Buttons on your keyboard.** Assign a button to Start / stop / again, then press it a few times.
   Does it act on **every** press, or only every second press? (Every second press means the button is set to toggle.)
2. Hit a drum pad. With "Play drum pads as notes" off it should do nothing; with it on it should play a note.

## 4. Sound

1. **Settings → Sound → Play a test chord.** Try both the piano and the synth. Do both play? Is one much louder? Any
   crackle or gaps?
2. A listening drill, e.g. **Minor or major 3rd? (by ear)**. Are the notes clear? Is the pace comfortable?
3. **Jam.** Are the backing chords and call phrases balanced against what you play?

## 5. Latency and timing

1. **Settings → Timing → Start the latency test.** Tap along. Write down the correction it suggests, and the line
   "Output latency reported by the browser: … ms".
2. Does a key press sound instant, or late?
3. A drill in **Tempo** mode. When you feel on time, does it mark you on time?

## 6. Desktop app

```bash
pnpm desktop
```

1. Does it open? Does step 1 (MIDI notes) work inside it? Does it play sound?

## What to send back

- Your OS and version, and your browser and version.
- For each step: its number, *worked* / *didn't* / *not sure*, and what you saw.

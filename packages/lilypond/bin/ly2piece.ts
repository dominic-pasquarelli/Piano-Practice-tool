/**
 * Prints a .ly file's staves in the app's piece notation, with what was changed, to start a piece from.
 * Run: npx jiti packages/lilypond/bin/ly2piece.ts <file.ly> <right-hand music name> [<left-hand music name>]
 * A name may start with the settings put before it, joined by +: `global+upper` reads `global`'s key, time and upbeat.
 * Names joined by | are read side by side as one hand's voices: `melody|accompaniment`. A name may be a staff's, as a
 * file writes it in place: `\new Staff = "up" { … }`.
 */
import { readFileSync } from 'node:fs';
import { lyLanguage, lyVariable, readLy, writePart } from '../src/index';

const [file, ...names] = process.argv.slice(2);
if (!file || !names.length) {
  console.error('Usage: ly2piece <file.ly> <right-hand music name> [<left-hand music name>]');
  process.exit(1);
}
const text = readFileSync(file, 'utf8');
for (const [k, name] of names.entries()) {
  const parts = name.split('+'), staff = parts.pop()!.split('|');
  const music = readLy(staff.length > 1 ? staff.map((v) => lyVariable(text, v)) : lyVariable(text, staff[0]), lyLanguage(text), parts.map((p) => lyVariable(text, p)));
  const part = writePart(music);
  console.log(`// ${k ? 'L' : 'R'} (${name}): ${music.key ?? 'key?'}, ${music.time.top}/${music.time.bottom}${music.pickup ? `, upbeat ${music.pickup}` : ''}, ${part.bars.length} bars`);
  for (let i = 0; i < part.bars.length; i += 4) console.log(`  '${part.bars.slice(i, i + 4).map((b) => `${b} |`).join(' ')}'`);
  for (const c of part.changes) console.log(`  // ${c}`);
}

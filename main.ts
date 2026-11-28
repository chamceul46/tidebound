// TIDEBOUND's hand-in (Node 22, standard library only): the game is this directory's game/ folder,
// plain static files a desktop browser loads offline (game/index.html and its ES modules, no library
// and no network request), and this program hands it in. It copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The page and the modules TIDEBOUND cannot play without: the entry refuses to ship without them. */
const REQUIRED = [
  'game/index.html',
  'game/src/main.js',
  'game/src/config.js',
  'game/src/game.js',
  'game/src/world.js',
  'game/src/tide.js',
  'game/src/player.js',
  'game/src/input.js',
  'game/src/render.js',
  'game/src/shots.js',
  'game/src/random.js',
];

for (const path of REQUIRED) {
  if (!existsSync(join(here, path))) {
    console.error(`main.ts: missing ${path}: TIDEBOUND cannot ship without it`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);

// A short receipt of what went out, so a hand-in says what it shipped.
const modules = readdirSync(join(out, 'game/src')).filter((name) => name.endsWith('.js'));
const shotBytes = existsSync(join(out, 'screenshots'))
  ? readdirSync(join(out, 'screenshots')).filter((name) => /\.(png|jpe?g)$/i.test(name)).length
  : 0;
const sourceBytes = REQUIRED.reduce((total, path) => total + statSync(join(out, path)).size, 0);
console.log(`TIDEBOUND: ${modules.length} modules (${sourceBytes} bytes), ${shotBytes} screenshots, dossier.json ${dossier.length} bytes -> ${out}`);

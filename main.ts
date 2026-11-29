// Ember & Tide: Elemental Clash — hand-in entrypoint.
//
// Copies the playable game (game/) and its screenshots (screenshots/) from
// this repository into the grader's output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts, so the
// scorer can verify the dossier byte-for-byte against the handed-in files.
//
// Runs on Node 22+ with the standard library only, no network, read-only
// outside the output directory, and finishes well inside the 10 s limit.
// Usage: `node main.ts [output-dir]` — the output directory defaults to
// /output (the grader's mount). Outside the grader, pass a directory to
// write into instead; only that directory's *contents* are cleared first,
// never the directory itself (the grader mounts it).

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps the bounty's gate hands buildDossier: 160 KiB of dossier text,
// at most 4 screenshots of 256 KiB each, at most 993 game entries totalling
// 48 MiB, paths of at most 1000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearDirectoryContents(dir) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function main() {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = process.argv[2] || '/output';

  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) throw new Error(`no game/ directory in ${repoRoot}`);
  if (!existsSync(shotsDir)) throw new Error(`no screenshots/ directory in ${repoRoot}`);

  // Pre-flight: the entry is not submittable without its page, and a shot
  // over the byte cap would make buildDossier refuse the whole dossier.
  // Fail loudly here, before anything is copied, instead of handing the
  // grader a half-written output directory.
  if (!existsSync(join(gameDir, 'index.html'))) throw new Error('no game/index.html in the repository');
  const shotNames = readdirSync(shotsDir).sort();
  if (shotNames.length < 3 || shotNames.length > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shotNames.length}`);
  }
  for (const name of shotNames) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > DOSSIER_CAPS.screenshots.max_bytes) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over the ${DOSSIER_CAPS.screenshots.max_bytes} cap`);
    }
  }

  clearDirectoryContents(outDir);
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  console.log(JSON.stringify({ output: outDir, screenshots: shotNames, dossier_bytes: dossier.length }));
}

main();

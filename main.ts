// Ledgerleaf: a household budget site, handed in for make.fun (Node 22, standard library only).
//
// The site is app/: plain static files (ES modules, CSS, no build step) that load nothing over the network.
// This program copies app/ and screenshots/ next to it into the output directory and writes dossier.json with
// the vendored make.fun library, which must stay byte for byte as the kit ships it.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader the output directory is /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

// 评分器自身的上限：text_max_bytes 决定文本截断；其余上限让超标的提交在本地就被拒绝
const SCORER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyDir(name: string): void {
  const source = join(repoRoot, name);
  const target = join(outDir, name);
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) cpSync(source, target, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyDir('app');
copyDir('screenshots');
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, SCORER_CAPS));

// SPDX-License-Identifier: AGPL-3.0-only
// Keeps the bundled AIOStreams engine (scripts/desktop/runtime-pins.json,
// `engine`) on the version upstream's server image uses: ARG ENGINE_VERSION in
// upstream's Dockerfile, which arrives with every upstream sync.
//
//   node scripts/upstream/engine.mjs check    fail if the pin and the Dockerfile differ
//   node scripts/upstream/engine.mjs update   move the pin to the Dockerfile's version
//
// `update` takes the Windows build's SHA-256 from the release's SHA256SUMS and
// the tag's commit from the engine repository, so the build can verify both.
// Upstream Sync runs it in `prepare`; Pull Request CI runs `check`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { engineVersionFromDockerfile, sha256FromSums } from './lib.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pinsPath = path.join(repo, 'scripts/desktop/runtime-pins.json');
export const ENGINE_ASSET = 'aiostreams-engine-windows-amd64.zip';

const readPins = () => JSON.parse(fs.readFileSync(pinsPath, 'utf8'));

/** The engine tag upstream's Dockerfile pins, and ours. */
export function engineVersions() {
  const dockerfile = path.join(repo, 'Dockerfile');
  const upstream = fs.existsSync(dockerfile) ? engineVersionFromDockerfile(fs.readFileSync(dockerfile, 'utf8')) : null;
  return { upstream, pinned: readPins().engine?.tag ?? null };
}

export function checkEngine() {
  const { upstream, pinned } = engineVersions();
  if (!upstream) throw new Error("Upstream's Dockerfile names no ENGINE_VERSION; check how upstream now gets the engine.");
  if (upstream !== pinned) {
    throw new Error(`The bundled engine is ${pinned}, upstream's server uses ${upstream}. Run: node scripts/upstream/engine.mjs update`);
  }
  console.log(`Bundled AIOStreams engine ${pinned} matches upstream's ENGINE_VERSION.`);
}

/** Moves the pin to upstream's version. Returns the new tag, or null when already there. */
export async function updateEnginePin() {
  const { upstream, pinned } = engineVersions();
  if (!upstream || upstream === pinned) return null;
  const pins = readPins();
  const repository = pins.engine?.repository ?? 'https://github.com/AIOStreams/engine.git';
  const releases = repository.replace(/\.git$/, '') + `/releases/download/${upstream}`;
  const response = await fetch(`${releases}/SHA256SUMS`);
  if (!response.ok) throw new Error(`SHA256SUMS of engine ${upstream}: HTTP ${response.status}`);
  const sha256 = sha256FromSums(await response.text(), ENGINE_ASSET);
  if (!sha256) throw new Error(`Engine ${upstream} lists no ${ENGINE_ASSET} in SHA256SUMS`);
  // The peeled entry (^{}) is the commit an annotated tag points to.
  const refs = execFileSync('git', ['ls-remote', repository, `refs/tags/${upstream}`, `refs/tags/${upstream}^{}`], { encoding: 'utf8' })
    .trim().split('\n').filter(Boolean).map((line) => line.split('\t'));
  const commit = (refs.find(([, ref]) => ref.endsWith('^{}')) ?? refs[0])?.[0];
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error(`Engine ${upstream}: no commit for the tag`);
  pins.engine = {
    ...pins.engine,
    version: upstream.replace(/^v/, ''),
    repository,
    tag: upstream,
    commit,
    url: `${releases}/${ENGINE_ASSET}`,
    sha256,
  };
  fs.writeFileSync(pinsPath, JSON.stringify(pins, null, 2) + '\n');
  return upstream;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const command = process.argv[2];
  try {
    if (command === 'check') checkEngine();
    else if (command === 'update') {
      const moved = await updateEnginePin();
      console.log(moved ? `Engine pin moved to ${moved}.` : 'Engine pin already matches upstream.');
    } else {
      console.error('Usage: engine.mjs check|update');
      process.exit(2);
    }
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}

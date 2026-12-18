import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const outSwPath = join(root, 'out', 'sw.js');

if (!existsSync(outSwPath)) {
  console.log('[stamp-sw-version] out/sw.js not found, skipping.');
  process.exit(0);
}

let pkgVersion = '0.1.0';
try {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  if (pkg.version) pkgVersion = String(pkg.version);
} catch {
  // ignore
}

let gitSha = '';
try {
  gitSha = execSync('git rev-parse --short HEAD', {
    cwd: root,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
    .toString()
    .trim();
} catch {
  // ignore when git metadata is unavailable
}

let nextBuildId = '';
try {
  const buildIdPath = join(root, '.next', 'BUILD_ID');
  if (existsSync(buildIdPath)) {
    nextBuildId = readFileSync(buildIdPath, 'utf8').trim();
  }
} catch {
  // ignore
}

const parts = [
  `v${pkgVersion}`,
  gitSha || null,
  nextBuildId ? nextBuildId.slice(0, 8) : String(Date.now()),
].filter(Boolean);

const version = parts.join('-');
const swSource = readFileSync(outSwPath, 'utf8');
const updated = swSource.replace(
  /const CACHE_VERSION = ['"][^'"]+['"];/,
  `const CACHE_VERSION = '${version}';`
);

if (updated === swSource) {
  console.warn('[stamp-sw-version] CACHE_VERSION placeholder not found in out/sw.js');
} else {
  writeFileSync(outSwPath, updated, 'utf8');
  console.log(`[stamp-sw-version] Stamped out/sw.js CACHE_VERSION = ${version}`);
}

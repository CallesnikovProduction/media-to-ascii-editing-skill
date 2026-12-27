import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run with npm run test:package after npm run build.');
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const rootPeers = Object.fromEntries(
  ['remotion', '@remotion/media', 'react', 'react-dom', '@types/react']
    .map((name) => [name, lock.packages[`node_modules/${name}`].version]),
);

function verifyContents(files) {
  const paths = new Set(files.map(({path}) => path));
  const metadata = ['package.json', 'README.md', 'LICENSE', 'NOTICE'];
  for (const path of [...metadata, 'dist/index.js', 'dist/index.d.ts', 'dist/core/index.js',
    'dist/core/index.d.ts', 'docs/provenance.md', 'skills/remotion-ascii/SKILL.md',
    'skills/remotion-ascii/references/recipes.md']) {
    assert.ok(paths.has(path), `Missing from npm tarball: ${path}. Run npm run build first.`);
  }
  for (const path of paths) {
    assert.ok(metadata.includes(path) || /^dist\/(?:[\w-]+\/)*[\w-]+\.(?:js|d\.ts)$/.test(path) ||
      /^(?:docs|skills)\/(?:[\w-]+\/)*[\w-]+\.md$/.test(path), `Unexpected npm tarball entry: ${path}`);
  }
}

function verifyConsumer(scratch, packed, kind, coreOnly) {
  const cwd = join(scratch, kind);
  mkdirSync(cwd);
  const source = coreOnly ? 'core.ts' : 'root.tsx';
  copyFileSync(join(root, 'fixtures', 'package-consumer', source), join(cwd, source));
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({
    private: true,
    type: 'module',
    dependencies: {...(coreOnly ? {} : rootPeers), [packed.name]: `file:../${packed.filename}`},
  }));
  const run = (...args) => execFileSync(process.execPath, args, {cwd, stdio: 'inherit'});
  run(npm, 'install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock',
    coreOnly ? '--legacy-peer-deps' : '--strict-peer-deps');
  if (coreOnly) {
    const installed = readdirSync(join(cwd, 'node_modules')).filter((name) => !name.startsWith('.'));
    assert.deepEqual(installed, [packed.name], 'The core diagnostic must not have React or Remotion installed.');
  }
  run(join(root, 'node_modules', 'typescript', 'bin', 'tsc'), source,
    '--outDir', 'compiled', '--strict', '--module', 'NodeNext', '--target', 'ES2022', '--lib',
    coreOnly ? 'ES2022' : 'ES2022,DOM,DOM.Iterable',
    // @remotion/media 4.0.551 ships extensionless imports in its own declarations.
    ...(coreOnly ? [] : ['--jsx', 'react-jsx', '--skipLibCheck']));
  run(join('compiled', `${kind}.js`));
  console.log(`${kind}: isolated ESM import and TypeScript usage passed`);
}

const scratch = mkdtempSync(join(tmpdir(), 'remotion-ascii-package-'));
try {
  // CI has already built dist; the ordinary npm pack command still runs prepack.
  const [packed] = JSON.parse(execFileSync(process.execPath,
    [npm, 'pack', '--json', '--ignore-scripts', '--pack-destination', scratch],
    {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']}));
  verifyContents(packed.files);
  console.log(`${packed.filename}: verified ${packed.files.length} entries (${packed.size} bytes)`);
  verifyConsumer(scratch, packed, 'root', false);
  verifyConsumer(scratch, packed, 'core', true);
} finally {
  rmSync(scratch, {recursive: true, force: true});
}

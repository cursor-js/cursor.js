// Checks that every publishable package ships the files its package.json points to.
// Run after a build: `node scripts/check-packages.mjs`. Exits with 1 when a target is missing.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const packagesDir = join(root, 'packages');

/** Collects the file paths that `main`, `module`, `types`, `bin` and `exports` refer to. */
function entryTargets(pkg) {
  const targets = new Set();
  const add = (value) => {
    if (typeof value === 'string') targets.add(value.replace(/^\.\//, ''));
    else if (value && typeof value === 'object') Object.values(value).forEach(add);
  };
  add(pkg.main);
  add(pkg.module);
  add(pkg.types);
  add(pkg.typings);
  add(pkg.bin);
  add(pkg.exports);
  return [...targets];
}

let failures = 0;

for (const name of readdirSync(packagesDir)) {
  const dir = join(packagesDir, name);
  const manifestPath = join(dir, 'package.json');
  if (!existsSync(manifestPath)) continue;

  const pkg = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (pkg.private) continue;

  const [packed] = JSON.parse(
    execSync('npm pack --dry-run --json --ignore-scripts', {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  );
  const files = new Set(packed.files.map((file) => file.path));
  const missing = entryTargets(pkg).filter((target) => !files.has(target));

  if (missing.length > 0) {
    failures += missing.length;
    console.error(`✗ ${pkg.name}: the package would not contain ${missing.join(', ')}`);
  } else {
    console.log(`✓ ${pkg.name}: ${files.size} files, every entry point included`);
  }
}

if (failures > 0) {
  console.error('\nBuild the packages before packing or publishing them.');
  process.exit(1);
}

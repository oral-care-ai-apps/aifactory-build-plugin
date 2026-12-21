import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'prepare-preview.mjs');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function repo({ publish, launch, trackLaunch }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'aif-preview-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'test');
  mkdirSync(path.join(dir, '.aifactory'));
  writeFileSync(path.join(dir, '.aifactory', 'publish.json'), JSON.stringify(publish));
  writeFileSync(path.join(dir, 'package.json'), '{}');
  writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '');
  if (launch) {
    mkdirSync(path.join(dir, '.claude'));
    writeFileSync(path.join(dir, '.claude', 'launch.json'), JSON.stringify(launch));
  }
  if (trackLaunch) git(dir, 'add', '-A'); else git(dir, 'add', '.aifactory', 'package.json', 'pnpm-lock.yaml');
  git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}
const run = (dir) => JSON.parse(execFileSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' }));

test('untracked: writes its own config with the app\'s package manager, kept out of git', () => {
  const dir = repo({ publish: { appName: 'x' } });
  try {
    const r = run(dir);
    assert.equal(r.name, 'app');
    assert.equal(r.command, 'pnpm run dev');
    assert.equal(git(dir, 'status', '--porcelain'), '', 'nothing shows up as a change');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tracked: uses the repository\'s own configuration and never edits the file', () => {
  const launch = { version: '0.0.1', configurations: [{ name: 'web', runtimeExecutable: 'pnpm', runtimeArgs: ['--filter', 'web', 'dev'], port: 3000 }, { name: 'api', runtimeExecutable: 'pnpm', runtimeArgs: ['--filter', 'api', 'dev'], port: 4000 }] };
  for (const [publish, expected] of [
    [{ preview: { launchConfig: 'web' } }, 'web'],
    [{ preview: { port: 4000 } }, 'api'],
  ]) {
    const dir = repo({ publish, launch, trackLaunch: true });
    try {
      const before = readFileSync(path.join(dir, '.claude', 'launch.json'), 'utf8');
      const r = run(dir);
      assert.equal(r.name, expected);
      assert.equal(r.source, 'repository');
      assert.equal(readFileSync(path.join(dir, '.claude', 'launch.json'), 'utf8'), before);
      assert.equal(git(dir, 'status', '--porcelain'), '');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  const dir = repo({ publish: {}, launch, trackLaunch: true });
  try {
    assert.equal(run(dir).error, 'no-matching-launch-config', 'two configs, none named or on the port');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

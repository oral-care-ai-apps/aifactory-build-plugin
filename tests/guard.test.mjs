import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCommand, checkWrite } from '../hooks/scripts/guard.mjs';
import { DEFAULT_PROTECTED, detectPackageManager, isEnvFile, isProtected, productionConfig } from '../lib/config.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.platform === 'win32' ? 'C:\\apps\\demo' : '/apps/demo';
const on = { autoPublish: true, contact: 'itm8', protectedPaths: DEFAULT_PROTECTED, packageManager: { install: 'npm ci' } };
const off = { ...on, autoPublish: false };
const ctx = (cfg = on, branch = 'update/20261214-green-button') => ({ root, cfg, branch });
const decision = (r) => r?.hookSpecificOutput.permissionDecision ?? 'ask';
// Fake secrets are assembled at runtime so no secret-shaped literal sits in this file.
const fakeToken = ['gh', 'p_', 'x'.repeat(36)].join('');
const fakeKey = ['api', 'Key = "', 'z'.repeat(16), '"'].join('');

test('allows the guided flow commands', () => {
  for (const c of [
    'git status',
    'git fetch origin',
    'git switch main',
    'git pull --ff-only origin main',
    'git switch -c update/20261214-green-button',
    'git switch -c update/20261214-undo-12 origin/main',
    'git add -A',
    'git commit -m "Make the save button green"',
    'git merge --no-edit origin/main',
    'git push -u origin HEAD',
    'git push -u origin HEAD && gh pr create --base main --title "Green button" --body "Made the button green."',
    'gh pr merge --auto --squash --delete-branch',
    'gh pr checks --watch',
    'gh pr list --state merged --author @me --limit 5 --json number,title,mergeCommit,mergedAt',
    'gh run watch 123 --exit-status',
    'git revert --no-edit HEAD',
    'git revert --no-edit 1a2b3c4d',
    'npm ci',
    'npm run db:up',
    'cp .env.example .env',
    'Copy-Item .env.example .env',
  ]) assert.equal(decision(checkCommand(c, ctx())), 'allow', c);
});

test('denies dangerous git and gh', () => {
  for (const c of [
    'git push --force',
    'git push -f origin update/x',
    'git push origin HEAD:main',
    'git push origin main',
    'git commit --no-verify -m "x"',
    'git reset --hard HEAD~1',
    'git clean -fd',
    'git add -f .env',
    'gh pr merge 12 --squash',
    'gh pr merge --admin --squash',
    'gh pr review 12 --approve',
    'gh api -X PUT repos/o/r/branches/main/protection',
    'gh repo edit --enable-auto-merge',
    'gh secret set FOO',
  ]) assert.equal(decision(checkCommand(c, ctx())), 'deny', c);
});

test('auto-merge only when the app is opted in', () => {
  assert.equal(decision(checkCommand('gh pr merge --auto --squash', ctx(off))), 'deny');
});

test('no commits or pushes while on main', () => {
  assert.equal(decision(checkCommand('git commit -m "x"', ctx(on, 'main'))), 'deny');
  assert.equal(decision(checkCommand('git push', ctx(on, 'main'))), 'deny');
  assert.equal(decision(checkCommand('git pull --ff-only origin main', ctx(on, 'main'))), 'allow');
});

test('shell writes to protected paths are denied, unknown commands fall back to the prompt', () => {
  assert.equal(decision(checkCommand('rm .github/workflows/deploy.yml', ctx())), 'deny');
  assert.equal(decision(checkCommand('echo x > infra/main.bicep', ctx())), 'deny');
  assert.equal(decision(checkCommand('Remove-Item drizzle/0001_init.sql', ctx())), 'deny');
  assert.equal(decision(checkCommand('curl https://example.com', ctx())), 'ask');
  assert.equal(decision(checkCommand('git status 2>&1', ctx())), 'ask');
  assert.equal(decision(checkCommand('git status && curl https://example.com', ctx())), 'ask');
});

test('secrets in commands are denied', () => {
  assert.equal(decision(checkCommand(`git commit -m "key ${fakeToken}"`, ctx())), 'deny');
});

test('file writes: protected, .env and secrets', () => {
  const p = (f) => (process.platform === 'win32' ? `${root}\\${f.replace(/\//g, '\\')}` : `${root}/${f}`);
  assert.equal(decision(checkWrite({ file_path: p('.github/workflows/deploy.yml'), content: 'x' }, ctx())), 'deny');
  assert.equal(decision(checkWrite({ file_path: p('.aifactory/publish.json'), content: '{}' }, ctx())), 'deny');
  assert.equal(decision(checkWrite({ file_path: p('src/server/db/schema.ts'), content: 'x' }, ctx())), 'deny');
  assert.equal(decision(checkWrite({ file_path: p('.env'), content: 'A=1' }, ctx())), 'deny');
  assert.equal(decision(checkWrite({ file_path: p('src/web/App.tsx'), new_string: `const ${fakeKey};` }, ctx())), 'deny');
  assert.equal(checkWrite({ file_path: p('src/web/App.tsx'), new_string: '<Button tone="green" />' }, ctx()), null);
});

test('path helpers', () => {
  assert.ok(isProtected('infra/modules/app.bicep'));
  assert.ok(isProtected('main.bicep'));
  assert.ok(!isProtected('src/web/pages/Home.tsx'));
  assert.ok(isEnvFile('.env.local'));
  assert.ok(!isEnvFile('.env.example'));
});

test('names no organisation when the app sets no contact', () => {
  const noContact = { autoPublish: true, protectedPaths: DEFAULT_PROTECTED };
  const file = root + (process.platform === 'win32' ? '\\.github\\workflows\\deploy.yml' : '/.github/workflows/deploy.yml');
  const reason = checkWrite({ file_path: file, content: 'x' }, { root, cfg: noContact })
    ?.hookSpecificOutput.permissionDecisionReason ?? '';
  assert.match(reason, /the team that looks after this app/);
  assert.doesNotMatch(reason, /itm8/i);
});

test('package managers: detection and the exact install command', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'aif-pm-'));
  const write = (f, c = '') => writeFileSync(path.join(dir, f), c);
  const reset = () => rmSync(dir, { recursive: true, force: true });
  try {
    write('package.json', '{}');
    assert.equal(detectPackageManager(dir).install, 'npm install');
    write('package-lock.json', '{}');
    assert.equal(detectPackageManager(dir).install, 'npm ci');
    write('pnpm-lock.yaml');
    assert.deepEqual([detectPackageManager(dir).name, detectPackageManager(dir).ambiguous], ['npm', true], 'two lockfiles: npm, flagged');
    rmSync(path.join(dir, 'package-lock.json'));
    assert.equal(detectPackageManager(dir).install, 'pnpm install --frozen-lockfile');
    write('package.json', '{"packageManager":"yarn@4.5.0"}');
    assert.equal(detectPackageManager(dir).install, 'yarn install --immutable');
    write('package.json', '{"packageManager":"yarn@1.22.22"}');
    assert.equal(detectPackageManager(dir).install, 'yarn install --frozen-lockfile');
    assert.equal(detectPackageManager(dir, 'pnpm').run, 'pnpm run');
  } finally { reset(); }
});

test('pnpm and yarn: run scripts and frozen installs allowed, package changes denied', () => {
  const pnpm = { ...on, packageManager: { install: 'pnpm install --frozen-lockfile' } };
  for (const c of ['pnpm install --frozen-lockfile', 'pnpm run dev', 'pnpm run setup:local', 'yarn run build', 'npm run lint']) {
    assert.equal(decision(checkCommand(c, ctx(pnpm))), 'allow', c);
  }
  assert.equal(decision(checkCommand('npm ci', ctx(pnpm))), 'ask', 'only the app\'s own install is pre-approved');
  for (const c of ['npm install left-pad', 'npm i -D vitest', 'pnpm add zod', 'pnpm install zod', 'yarn add react', 'npm uninstall react', 'pnpm update', 'npx some-tool']) {
    assert.equal(decision(checkCommand(c, ctx(pnpm))), 'deny', c);
  }
  for (const c of ['npm install -g pnpm', 'npm install -g yarn@1.22.22']) {
    assert.equal(decision(checkCommand(c, ctx(pnpm))), 'allow', c);
  }
});

test('production by workflow_dispatch: only the configured command, only when opted in', () => {
  const production = productionConfig({ trigger: 'dispatch', inputs: { environment: 'prod' } }, 'deploy.yml');
  assert.equal(production.command, 'gh workflow run deploy.yml --ref main -f environment=prod');
  assert.equal(productionConfig({}, 'deploy.yml').command, null);
  assert.equal(productionConfig({ trigger: 'dispatch', inputs: { 'x;rm': 'y' } }, 'deploy.yml').command, 'gh workflow run deploy.yml --ref main', 'unsafe inputs are dropped');
  const cfg = { ...on, production };
  assert.equal(decision(checkCommand(production.command, ctx(cfg, 'main'))), 'allow');
  assert.equal(decision(checkCommand('gh workflow run deploy.yml --ref main -f environment=test', ctx(cfg))), 'deny');
  assert.equal(decision(checkCommand('gh workflow run other.yml', ctx(cfg))), 'deny');
  assert.equal(decision(checkCommand(production.command, ctx({ ...cfg, autoPublish: false }))), 'deny');
});

test('protected paths cover monorepos, lockfiles and dependencies', () => {
  for (const f of ['apps/web/Dockerfile', 'packages/db/src/schema.ts', 'apps/api/drizzle/0001.sql', 'pnpm-lock.yaml', 'yarn.lock',
    'apps/web/package.json', 'package.json', '.npmrc', 'pnpm-workspace.yaml', 'prisma/schema.prisma', 'compose.yaml', 'infra/main.tf']) {
    assert.ok(isProtected(f), f);
  }
  for (const f of ['apps/web/src/pages/Home.tsx', 'src/web/content.ts', 'README.md', 'apps/web/src/app.css']) {
    assert.ok(!isProtected(f), f);
  }
});

test('app-specific branch prefix and merge method', () => {
  const cfg = { ...on, branchPrefix: 'change/', mergeMethod: 'merge' };
  for (const c of ['git switch -c change/20261221-button', 'git switch change/20261221-button', 'gh pr merge 17 --auto --merge', 'git branch --list change/*', 'sleep 60', 'Start-Sleep 60']) {
    assert.equal(decision(checkCommand(c, ctx(cfg))), 'allow', c);
  }
  assert.equal(decision(checkCommand('gh pr merge 17 --auto --squash', ctx(cfg))), 'deny', 'other merge method');
  assert.equal(decision(checkCommand('git switch -c update/20261221-x', ctx(cfg))), 'ask', 'other prefix is not pre-approved');
  assert.equal(decision(checkCommand('gh pr merge 17 --auto --squash', ctx(on))), 'allow', 'default stays squash');
  assert.equal(decision(checkCommand('sleep 600', ctx(cfg))), 'ask');
});

test('app settings from the plugin, matched by the repository address', async () => {
  const { remoteSlug, readPublishConfig } = await import('../lib/config.mjs');
  const { execFileSync } = await import('node:child_process');
  const { mkdirSync, existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = mkdtempSync(path.join(tmpdir(), 'aif-remote-'));
  const appsDir = path.join(pluginRoot, 'apps', 'example.test', 'contoso');
  const appFile = path.join(appsDir, 'expenses.app.json');
  const hadApps = existsSync(path.join(pluginRoot, 'apps'));
  try {
    execFileSync('git', ['init', '-q', dir]);
    execFileSync('git', ['-C', dir, 'remote', 'add', 'origin', 'https://example.test/Contoso/Expenses.App.git']);
    assert.equal(remoteSlug(dir), 'example.test/contoso/expenses.app');
    assert.equal(readPublishConfig(dir), null, 'no settings anywhere');
    mkdirSync(appsDir, { recursive: true });
    writeFileSync(appFile, JSON.stringify({ autoPublish: true, branchPrefix: 'change/', mergeMethod: 'merge', healthPath: '/healthz' }));
    const cfg = readPublishConfig(dir);
    assert.deepEqual([cfg.source, cfg.autoPublish, cfg.branchPrefix, cfg.mergeMethod, cfg.healthPath], ['plugin', true, 'change/', 'merge', '/healthz']);
    execFileSync('git', ['-C', dir, 'remote', 'set-url', 'origin', 'git@example.test:contoso/expenses.app.git']);
    assert.equal(readPublishConfig(dir)?.source, 'plugin', 'ssh remote matches too');
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(hadApps ? path.join(pluginRoot, 'apps', 'example.test') : path.join(pluginRoot, 'apps'), { recursive: true, force: true });
  }
});

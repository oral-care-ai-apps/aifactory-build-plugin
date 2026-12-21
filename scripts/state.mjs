#!/usr/bin/env node
// Prints the guided flow's state as JSON for /aifactory:build. Never prints secrets or file contents.
//   node scripts/state.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PUBLISH_FILE, WORK_PREFIX, detectPackageManager, git, readPublishConfig, repoRoot } from '../lib/config.mjs';

function version(cmd, args = ['--version']) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n')[0];
  } catch { return null; }
}

const cwd = process.cwd();
const root = repoRoot(cwd);
const cfg = readPublishConfig(root);

// The GitHub host comes from the app's own remote: github.com, a GitHub Enterprise Cloud host
// such as contoso.ghe.com, or a company's own GitHub Enterprise Server. Nothing is assumed.
function remoteHost() {
  if (!root) return null;
  let url;
  try { url = git(['remote', 'get-url', 'origin'], root); } catch { return null; }
  if (!url) return null;
  const m = url.match(/^[a-z+]+:\/\/(?:[^@/]+@)?([^/:]+)/i) ?? url.match(/^[^@\s]+@([^:]+):/);
  return m ? m[1].toLowerCase() : null;
}
const ghHost = remoteHost();

const setup = {
  git: version('git'),
  gh: version('gh'),
  node: process.version,
  docker: version('docker'),
  ghHost,
  ghSignedIn: version('gh', ghHost ? ['auth', 'status', '--hostname', ghHost] : ['auth', 'status']) !== null,
};
setup.missing = ['git', 'gh'].filter((t) => !setup[t]);

// The app's package manager, and whether it's on this laptop. pnpm and yarn can be added for this
// user only with `npm install -g pnpm` (pre-approved).
const pm = cfg?.packageManager ?? (root && existsSync(path.join(root, 'package.json')) ? detectPackageManager(root) : null);
if (pm) {
  pm.available = pm.name === 'npm' || version(pm.name) !== null;
  if (!pm.available) setup.missing.push(pm.name);
}

let pkg = null;
if (root && existsSync(path.join(root, 'package.json'))) {
  try { pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { pkg = null; }
}

const app = {
  folder: root,
  isGitRepo: Boolean(root),
  hasPublishConfig: Boolean(cfg),
  configSource: cfg?.source ?? null,
  branchPrefix: cfg?.branchPrefix ?? WORK_PREFIX,
  mergeMethod: cfg?.mergeMethod ?? 'squash',
  healthPath: cfg?.healthPath ?? null,
  publishConfigInvalid: Boolean(cfg?.invalid),
  name: cfg?.appName ?? (root ? path.basename(root) : null),
  autoPublish: Boolean(cfg?.autoPublish),
  productionUrl: cfg?.productionUrl ?? null,
  testUrl: cfg?.testUrl ?? null,
  deployWorkflow: cfg?.deployWorkflow ?? null,
  contact: cfg?.contact ?? null,
  preview: cfg?.preview ?? null,
  scripts: pkg?.scripts ? Object.keys(pkg.scripts) : [],
  packageManager: pm,
  prepare: cfg?.prepare ?? [],
  production: cfg?.production ?? null,
  needsDatabase: Boolean(pkg?.scripts?.['db:up']),
  hasEnvFile: Boolean(root && existsSync(path.join(root, '.env'))),
  hasEnvExample: Boolean(root && existsSync(path.join(root, '.env.example'))),
  dependenciesInstalled: Boolean(root && existsSync(path.join(root, 'node_modules'))),
};

let work = null;
if (root) {
  const branch = git(['branch', '--show-current'], root);
  const prefix = cfg?.branchPrefix ?? WORK_PREFIX;
  const updates = (git(['branch', '--list', `${prefix}*`, '--format=%(refname:short)'], root) ?? '').split('\n').filter(Boolean);
  const inUpdate = Boolean(branch?.startsWith(prefix));
  const ahead = inUpdate ? Number(git(['rev-list', '--count', 'origin/main..HEAD'], root) ?? 0) : 0;
  const uncommitted = (git(['status', '--porcelain'], root) ?? '').split('\n').filter(Boolean).length;
  const checkpoints = inUpdate
    ? (git(['log', '--format=%h %s', 'origin/main..HEAD'], root) ?? '').split('\n').filter(Boolean).slice(0, 20)
    : [];
  work = {
    branch,
    inUpdate,
    otherUpdates: updates.filter((b) => b !== branch),
    changesSaved: ahead,
    changesNotSaved: uncommitted,
    checkpoints,
    behindMain: inUpdate ? Number(git(['rev-list', '--count', 'HEAD..origin/main'], root) ?? 0) : 0,
  };
}

let lastPublish = null;
const gitDir = root ? git(['rev-parse', '--git-dir'], root) : null;
const stateFile = gitDir ? path.resolve(root, gitDir, 'aifactory', 'last-publish.json') : null;
if (stateFile && existsSync(stateFile)) {
  try { lastPublish = JSON.parse(readFileSync(stateFile, 'utf8')); } catch { lastPublish = null; }
}

process.stdout.write(JSON.stringify({ publishFile: PUBLISH_FILE, setup, app, work, lastPublish }, null, 2));

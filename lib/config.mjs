// Shared helpers for the aifactory plugin: repository root, .aifactory/publish.json, protected
// paths and secret patterns. No dependencies: runs on the Node that Claude Code already needs.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PUBLISH_FILE = '.aifactory/publish.json';
export const WORK_PREFIX = 'update/';
export const MERGE_METHODS = ['squash', 'merge', 'rebase'];
const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// github.com/owner/repo from the origin remote (https or ssh), lowercased; null when there is none.
export function remoteSlug(root) {
  const url = git(['remote', 'get-url', 'origin'], root);
  const m = url?.match(/^(?:https?:\/\/(?:[^@/]+@)?|ssh:\/\/(?:[^@/]+@)?|[^@/]+@)([^/:]+)[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
  return m ? `${m[1]}/${m[2]}/${m[3]}`.toLowerCase() : null;
}

// Where an app's settings come from. First the app's own .aifactory/publish.json; else a file in
// this plugin's apps/ folder named after the app's address (apps/<host>/<owner>/<repo>.json,
// lowercase). The second lets a platform team opt an app in without changing its repository:
// only people who can write to the plugin's repository can change it.
export function publishConfigFile(root) {
  if (!root) return null;
  const own = path.join(root, PUBLISH_FILE);
  if (existsSync(own)) return { file: own, source: 'repository' };
  const slug = remoteSlug(root);
  if (!slug || slug.includes('..')) return null;
  const bundled = path.join(PLUGIN_ROOT, 'apps', ...slug.split('/')) + '.json';
  return existsSync(bundled) ? { file: bundled, source: 'plugin' } : null;
}

// Changes here go to review by the app's owners and are never published automatically.
// Pipeline, infrastructure, database, the opt-in flag itself, and the plugin's own local config.
// Patterns match at any depth where they start with **/, so monorepos (apps/*, packages/*) are
// covered too. Dependencies (package.json, lockfiles, workspace files) are protected: a business
// user never adds or upgrades packages.
export const DEFAULT_PROTECTED = [
  '.github/**',
  '.aifactory/**',
  'infra/**',
  '**/*.bicep',
  '**/*.bicepparam',
  '**/*.tf',
  '**/drizzle/**',
  '**/migrations/**',
  '**/prisma/**',
  '**/db/schema*',
  '**/db/migrate*',
  '**/drizzle.config.*',
  'packages/db/**',
  '**/Dockerfile',
  '**/Dockerfile.*',
  '**/*.dockerfile',
  '**/.dockerignore',
  'docker/**',
  '**/docker-compose*.yml',
  '**/docker-compose*.yaml',
  '**/compose*.yml',
  '**/compose*.yaml',
  'CODEOWNERS',
  '.gitattributes',
  '.husky/**',
  '**/package.json',
  '**/package-lock.json',
  '**/npm-shrinkwrap.json',
  '**/pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '**/yarn.lock',
  '.yarnrc.yml',
  '.yarn/**',
  '**/bun.lock',
  '**/bun.lockb',
  '**/.npmrc',
  'turbo.json',
  'nx.json',
];

export function git(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function repoRoot(cwd = process.cwd()) {
  const root = git(['rev-parse', '--show-toplevel'], cwd);
  return root ? path.resolve(root) : null;
}

// npm, pnpm or yarn, from the override in publish.json, package.json's packageManager field, or
// the lockfile, in that order. Returns the exact commands the guided flow runs, so the skill
// never has to guess and the guard can pre-approve exactly those.
export function detectPackageManager(root, override) {
  let declared = null;
  try {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    declared = typeof pkg.packageManager === 'string' ? pkg.packageManager : null;
  } catch { /* no package.json */ }
  const has = (f) => existsSync(path.join(root, f));
  let name = ['npm', 'pnpm', 'yarn'].includes(override) ? override : null;
  let version = null;
  const m = declared?.match(/^(npm|pnpm|yarn)@(\d+)/);
  if (!name && m) { name = m[1]; version = Number(m[2]); }
  if (m && m[1] === name) version = Number(m[2]);
  const locks = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].filter(has);
  if (!name) name = has('package-lock.json') ? 'npm' : has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : 'npm';
  const lockfile = { npm: 'package-lock.json', pnpm: 'pnpm-lock.yaml', yarn: 'yarn.lock' }[name];
  const yarnBerry = name === 'yarn' && ((version ?? 1) >= 2 || has('.yarnrc.yml'));
  const install = {
    npm: has('package-lock.json') || has('npm-shrinkwrap.json') ? 'npm ci' : 'npm install',
    pnpm: 'pnpm install --frozen-lockfile',
    yarn: yarnBerry ? 'yarn install --immutable' : 'yarn install --frozen-lockfile',
  }[name];
  // More than one lockfile and nothing declared: the guess may be wrong. The app's owners settle it
  // with "packageManager" in publish.json or package.json.
  const ambiguous = !override && !m && locks.length > 1;
  return { name, version, lockfile, hasLockfile: has(lockfile), ambiguous, install, run: `${name} run` };
}

// How production is reached after a publish is merged:
//   merge    - the deploy workflow runs on the merge and goes through test to production;
//   dispatch - the merge deploys to test only, and production is started by workflow_dispatch.
export function productionConfig(raw, deployWorkflow) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const trigger = p.trigger === 'dispatch' ? 'dispatch' : 'merge';
  const workflow = typeof p.workflow === 'string' ? p.workflow : deployWorkflow;
  const inputs = p.inputs && typeof p.inputs === 'object' ? p.inputs : {};
  const safe = (v) => /^[\w.-]+$/.test(String(v));
  const pairs = Object.entries(inputs).filter(([k, v]) => safe(k) && safe(v));
  const command = trigger === 'dispatch' && workflow && safe(workflow)
    ? ['gh workflow run', workflow, '--ref main', ...pairs.map(([k, v]) => `-f ${k}=${v}`)].join(' ')
    : null;
  return { trigger, workflow: workflow ?? null, inputs: Object.fromEntries(pairs), command };
}

export function readPublishConfig(root) {
  const found = publishConfigFile(root);
  if (!found) return null;
  const { file, source } = found;
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    const pm = detectPackageManager(root, raw.packageManager);
    return {
      autoPublish: raw.autoPublish === true,
      appName: typeof raw.appName === 'string' ? raw.appName : path.basename(root),
      productionUrl: raw.productionUrl ?? null,
      testUrl: raw.testUrl ?? null,
      deployWorkflow: raw.deployWorkflow ?? null,
      contact: raw.contact ?? 'the team that looks after this app',
      protectedPaths: [...DEFAULT_PROTECTED, ...(Array.isArray(raw.protectedPaths) ? raw.protectedPaths : [])],
      packageManager: pm,
      source,
      // How this app's own pipeline names change branches and merges pull requests, so the plugin
      // fits an existing flow instead of imposing its own.
      branchPrefix: /^[\w.-]+\/$/.test(raw.branchPrefix ?? '') ? raw.branchPrefix : WORK_PREFIX,
      mergeMethod: MERGE_METHODS.includes(raw.mergeMethod) ? raw.mergeMethod : 'squash',
      // Checked on the live app after the deploy, when the pipeline has no smoke test of its own.
      healthPath: typeof raw.healthPath === 'string' && /^\/[\w./-]*$/.test(raw.healthPath) ? raw.healthPath : null,
      // package.json scripts to run once after installing, e.g. ["setup:local"] for an app that
      // writes its local .env itself. Set by the app's owners, so they are pre-approved.
      prepare: Array.isArray(raw.prepare) ? raw.prepare.filter((x) => /^[\w:.-]+$/.test(x)) : [],
      preview: { command: `${pm.run} dev`, port: 5173, launchConfig: null, ...(raw.preview ?? {}) },
      production: productionConfig(raw.production, raw.deployWorkflow ?? null),
      invalid: false,
    };
  } catch {
    return { invalid: true, source, autoPublish: false, protectedPaths: DEFAULT_PROTECTED, contact: 'the team that looks after this app', branchPrefix: WORK_PREFIX, mergeMethod: 'squash' };
  }
}

// Minimal glob: ** any depth, * within one segment. Paths are compared repo-relative with /.
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

export function toRepoPath(root, file) {
  const abs = path.resolve(root ?? process.cwd(), file);
  const rel = root ? path.relative(root, abs) : file;
  return rel.split(path.sep).join('/');
}

export function isProtected(relPath, patterns = DEFAULT_PROTECTED) {
  if (!relPath || relPath.startsWith('../')) return false;
  return patterns.some((p) => globToRegExp(p).test(relPath));
}

// .env, .env.local, .env.production ... but not .env.example / .env.sample / .env.template.
export function isEnvFile(relPath) {
  const base = relPath.split('/').pop() ?? '';
  return /^\.env(\..+)?$/i.test(base) && !/\.(example|sample|template)$/i.test(base);
}

const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'a GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'a GitHub token'],
  [/\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}\b/, 'an AI service key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'a cloud access key'],
  [/AccountKey=[A-Za-z0-9+/=]{20,}/, 'a storage account key'],
  [/SharedAccessSignature=|[?&]sig=[A-Za-z0-9%+/=]{20,}/, 'a shared access signature'],
  [/\bxox[abpr]-[A-Za-z0-9-]{10,}\b/, 'a chat token'],
  [/(?:password|passwd|pwd|secret|client_secret|api[_-]?key)\s*[:=]\s*['"][^'"\s]{8,}['"]/i, 'a password or key'],
];

export function findSecret(text) {
  if (!text) return null;
  for (const [re, label] of SECRET_PATTERNS) if (re.test(text)) return label;
  return null;
}

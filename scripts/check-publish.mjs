#!/usr/bin/env node
// Decides whether the current update may be published, before anything is pushed. Prints JSON:
//   { ok, autoPublish, files, protectedChanged, envFiles, secrets, reasons }
//   node scripts/check-publish.mjs
// The pipeline makes the same decision again on GitHub; this only stops early and explains why.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { WORK_PREFIX, findSecret, git, isEnvFile, isProtected, readPublishConfig, repoRoot } from '../lib/config.mjs';

const root = repoRoot();
const cfg = readPublishConfig(root);
const reasons = [];

if (!root) reasons.push('not-a-repository');
if (!cfg) reasons.push('not-an-aifactory-app');
if (cfg?.invalid) reasons.push('publish-config-invalid');

const branch = root ? git(['branch', '--show-current'], root) : null;
if (!branch?.startsWith(cfg?.branchPrefix ?? WORK_PREFIX)) reasons.push('no-update-in-progress');

const dirty = root ? (git(['status', '--porcelain'], root) ?? '') : '';
if (dirty) reasons.push('unsaved-changes');

const files = root ? (git(['diff', '--name-only', 'origin/main...HEAD'], root) ?? '').split('\n').filter(Boolean) : [];
if (root && files.length === 0) reasons.push('nothing-to-publish');

const protectedChanged = files.filter((f) => isProtected(f, cfg?.protectedPaths));
const envFiles = files.filter(isEnvFile);
const secrets = [];
for (const f of files) {
  const abs = path.join(root, f);
  if (!existsSync(abs)) continue;
  try {
    const label = findSecret(readFileSync(abs, 'utf8'));
    if (label) secrets.push({ file: f, kind: label });
  } catch { /* binary or unreadable: the pipeline's secret scan covers it */ }
}
if (protectedChanged.length) reasons.push('protected-files-changed');
if (envFiles.length) reasons.push('env-file-in-change');
if (secrets.length) reasons.push('secret-in-change');

// The checks to run before sending, in this order: only scripts the app has, with its own package
// manager, so the skill never guesses between npm, pnpm and yarn.
let scripts = {};
try { scripts = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).scripts ?? {}; } catch { /* no package.json */ }
const run = cfg?.packageManager?.run ?? 'npm run';
const checks = ['lint', 'typecheck', 'test', 'build'].filter((s) => scripts[s]).map((s) => `${run} ${s}`);

const blocking = reasons.filter((r) => r !== 'protected-files-changed');
process.stdout.write(JSON.stringify({
  ok: blocking.length === 0,
  // Auto-publish needs the opt-in flag and no protected change; otherwise the change goes to review.
  autoPublish: Boolean(cfg?.autoPublish) && protectedChanged.length === 0,
  branch,
  files,
  protectedChanged,
  envFiles,
  secrets,
  reasons,
  checks,
  production: cfg?.production ?? null,
  mergeMethod: cfg?.mergeMethod ?? 'squash',
  healthPath: cfg?.healthPath ?? null,
  productionUrl: cfg?.productionUrl ?? null,
  contact: cfg?.contact ?? 'the team that looks after this app',
}, null, 2));

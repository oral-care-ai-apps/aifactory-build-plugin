#!/usr/bin/env node
// Remembers the last publish on this laptop (inside .git, never committed), for Undo and Status.
//   node scripts/record-publish.mjs <pr-number> <merge-commit-sha> <status> [summary words...]
// status: live | waiting-review | failed | undone
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { git, repoRoot } from '../lib/config.mjs';

const [pr, sha, status, ...summary] = process.argv.slice(2);
if (!/^\d+$/.test(pr ?? '') || !/^(?:[0-9a-f]{7,40}|-)$/.test(sha ?? '') || !/^(?:live|waiting-review|failed|undone)$/.test(status ?? '')) {
  process.stderr.write('usage: record-publish.mjs <pr-number> <merge-sha|-> <live|waiting-review|failed|undone> [summary]\n');
  process.exit(2);
}
const root = repoRoot();
const gitDir = path.resolve(root, git(['rev-parse', '--git-dir'], root));
const dir = path.join(gitDir, 'aifactory');
mkdirSync(dir, { recursive: true });
const record = { pr: Number(pr), mergeCommit: sha === '-' ? null : sha, status, summary: summary.join(' ').slice(0, 200), at: new Date().toISOString() };
writeFileSync(path.join(dir, 'last-publish.json'), JSON.stringify(record, null, 2));
process.stdout.write(JSON.stringify(record));

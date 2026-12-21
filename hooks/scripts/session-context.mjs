#!/usr/bin/env node
// SessionStart: in an AI Factory app, remind Claude that the person is not a developer and point
// to the build-mode skill. Silent everywhere else.
import { readFileSync } from 'node:fs';
import { git, readPublishConfig, repoRoot } from '../../lib/config.mjs';

let payload = {};
try { payload = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* no input */ }
const root = repoRoot(payload.cwd ?? process.cwd());
const cfg = readPublishConfig(root);
if (!cfg) process.exit(0);

const branch = git(['branch', '--show-current'], root) ?? '';
const inUpdate = branch.startsWith(cfg.branchPrefix ?? 'update/');
const lines = [
  `This folder is the AI Factory app "${cfg.appName}". The person may not be a developer.`,
  'Use the aifactory:build-mode skill: plain words only, never mention branches, commits or pull requests,',
  'and do the GitHub work yourself. The /aifactory:build command opens the menu.',
  inUpdate
    ? 'An update is in progress: offer to show the app, keep changing it, or publish.'
    : 'No update is in progress: offer to start updating the app.',
  cfg.autoPublish
    ? 'This app may publish without review when no protected part changes.'
    : `This app publishes through review by ${cfg.contact}.`,
  // An app can have its own instructions for Claude (CLAUDE.md, AGENTS.md). They still apply to what
  // the change may contain; the plugin decides how the change is saved, published and watched.
  'If the app has its own instructions for Claude, follow them for what a change may contain (texts,',
  'languages, design, test data, what is off limits). For saving, publishing and following the deploy,',
  'use the build-mode skill: it is set up for this app\'s branch names, merge method and pipeline.',
];
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join(' ') } }));

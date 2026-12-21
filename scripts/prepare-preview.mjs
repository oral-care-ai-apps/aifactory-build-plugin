#!/usr/bin/env node
// Gets the Claude desktop app ready to start the app in its browser pane (preview_start by name).
//   node scripts/prepare-preview.mjs
// Prints JSON: { name, url, command, source } or { error, contact }.
//
// Two cases, and in neither does anything end up in a published change:
//   - The repository tracks .claude/launch.json: never touch it. Use the configuration that
//     publish.json names (preview.launchConfig), else the one on the preview port, else the only
//     one. If none fits, say so: the app's owners add one or name it.
//   - It doesn't: write our own "app" configuration there and keep the file out of git through
//     .git/info/exclude, which is local to this laptop.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { git, readPublishConfig, repoRoot } from '../lib/config.mjs';

const out = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };

const root = repoRoot();
const cfg = readPublishConfig(root);
if (!root || !cfg || cfg.invalid) out({ error: 'not-an-aifactory-app' });

const port = Number(cfg.preview.port) || 5173;
const url = `http://localhost:${port}`;
const launchDir = path.join(root, '.claude');
const launchFile = path.join(launchDir, 'launch.json');
const rel = '.claude/launch.json';
const tracked = Boolean(git(['ls-files', '--error-unmatch', rel], root));

let launch = null;
if (existsSync(launchFile)) {
  try { launch = JSON.parse(readFileSync(launchFile, 'utf8')); } catch { launch = null; }
}

if (tracked) {
  const configs = Array.isArray(launch?.configurations) ? launch.configurations : [];
  const pick = (cfg.preview.launchConfig && configs.find((c) => c.name === cfg.preview.launchConfig))
    ?? configs.find((c) => Number(c.port) === port)
    ?? (configs.length === 1 ? configs[0] : null);
  if (!pick) out({ error: 'no-matching-launch-config', configs: configs.map((c) => c.name), contact: cfg.contact });
  const p = Number(pick.port) || port;
  out({ name: pick.name, url: pick.url ?? `http://localhost:${p}`, command: [pick.runtimeExecutable, ...(pick.runtimeArgs ?? [])].join(' '), source: 'repository' });
}

const [exe, ...args] = String(cfg.preview.command).split(/\s+/);
launch = launch && Array.isArray(launch.configurations) ? launch : { version: '0.0.1', configurations: [] };
launch.configurations = launch.configurations.filter((c) => c.name !== 'app');
launch.configurations.push({ name: 'app', runtimeExecutable: exe, runtimeArgs: args, port });
mkdirSync(launchDir, { recursive: true });
writeFileSync(launchFile, `${JSON.stringify(launch, null, 2)}\n`);

const exclude = path.resolve(root, git(['rev-parse', '--git-dir'], root), 'info', 'exclude');
mkdirSync(path.dirname(exclude), { recursive: true });
const current = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
if (!current.split(/\r?\n/).includes(rel)) appendFileSync(exclude, `${current.endsWith('\n') || !current ? '' : '\n'}${rel}\n`);

out({ name: 'app', url, command: cfg.preview.command, source: 'plugin' });

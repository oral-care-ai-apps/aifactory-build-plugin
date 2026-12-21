#!/usr/bin/env node
// PreToolUse guard for the aifactory plugin. Active only inside a repository that has
// .aifactory/publish.json (plus a few setup commands anywhere). It does three things:
//   deny  - force pushes, pushes or commits on main, bypassing checks, merging without the
//           pipeline, changing repository settings, editing protected paths, .env files, secrets;
//   allow - a short list of commands the guided flow needs, so a non-developer sees no prompts;
//   else  - says nothing, and Claude Code's normal permission prompt applies.
// This is a convenience layer on the laptop, not the security boundary: the pipeline, rulesets
// and CODEOWNERS on GitHub must enforce the same rules (see docs/pipeline-checklist.md).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  findSecret, git, isEnvFile, isProtected, readPublishConfig, repoRoot, toRepoPath,
} from '../../lib/config.mjs';

const PLUGIN_ROOT = process.env.CLAUDE_PLUGIN_ROOT ?? '';

const SETUP_ALLOW = [
  /^git --version$/,
  /^gh --version$/,
  /^node --version$/,
  /^npm --version$/,
  /^pnpm --version$/,
  /^yarn --version$/,
  // Installing the package manager an app needs, for this user only (no admin rights).
  /^npm install -g (?:pnpm|yarn)(?:@[\w.-]+)?$/,
  /^docker --version$/,
  /^docker info(?: --format \S+)?$/,
  /^gh auth status(?: --hostname [\w.-]+)?$/,
  /^gh repo clone [\w./:-]+(?: "[^"]+"| '[^']+'| [^\s"'`$;&|<>]+)?$/,
];

const APP_ALLOW = [
  /^git (?:status|diff|log|show|ls-files|remote -v|stash list)(?: [^;&|<>`$]*)?$/,
  /^git fetch(?: origin)?(?: --prune)?$/,
  /^git pull --ff-only(?: origin main)?$/,
  /^git (?:switch|checkout) main$/,
  /^git add (?:-A|\.)$/,
  /^git commit -m (?:"[^"`$]*"|'[^']*')$/,
  /^git merge (?:--no-edit )?origin\/main$/,
  /^git merge --abort$/,
  /^git revert --no-edit [0-9a-f]{7,40}$/,
  /^git revert --no-edit HEAD$/,
  /^git rev-parse(?: --[\w-]+)*(?: [\w/@^~.-]+)?$/,
  /^git branch(?: --show-current)?$/,
  /^git push(?: -u origin HEAD)?$/,
  /^gh pr (?:view|checks|list|status|diff)(?: [^;&|<>`$]*)?$/,
  /^gh pr create (?:[^;&|<>`$]*)$/,
  /^gh run (?:list|view|watch)(?: [^;&|<>`$]*)?$/,
  /^(?:cp|Copy-Item) \.env\.example \.env$/,
  // Installs that only follow the lockfile, and running the app's own scripts. The exact install
  // command for this app comes from detectPackageManager(); see appAllow().
  /^(?:npm|pnpm|yarn) run [\w:.-]+$/,
  /^npm test$/,
  // Waiting between checks on a deploy that starts late.
  /^(?:sleep (?:[1-9]|[1-9]\d|1[0-7]\d|180)|Start-Sleep(?: -Seconds)? (?:[1-9]|[1-9]\d|1[0-7]\d|180))$/,
];

// Adding, removing or upgrading packages changes package.json and the lockfile, which are
// protected: that's for the app's developers.
const PACKAGE_CHANGE = /^(?:npm (?:i|install|add|uninstall|remove|rm|un|update|upgrade|up)(?: (?!-g (?:pnpm|yarn)\b)[^\s]+)+|pnpm (?:add|remove|rm|uninstall|update|up|upgrade)\b|pnpm (?:i|install) (?!--frozen-lockfile$)\S|yarn (?:add|remove|upgrade|up)\b|npx\s)/;

const esc = (x) => x.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// Commands whose exact form depends on the app: its branch prefix and merge method.
function appSpecific(cfg) {
  const prefix = esc(cfg?.branchPrefix ?? 'update/');
  const method = cfg?.mergeMethod ?? 'squash';
  return [
    new RegExp(`^git (?:switch|checkout) ${prefix}[\\w.-]+$`),
    new RegExp(`^git (?:switch -c|checkout -b) ${prefix}[\\w.-]+(?: origin\\/main)?$`),
    new RegExp(`^git branch --list(?: ${prefix}\\*| "${prefix}\\*"| '${prefix}\\*')?$`),
    new RegExp(`^gh pr merge(?: \\d+)? --auto --${method}(?: --delete-branch)?$`),
  ];
}

function appAllow(seg, cfg) {
  if (APP_ALLOW.some((re) => re.test(seg))) return true;
  if (appSpecific(cfg).some((re) => re.test(seg))) return true;
  if (cfg?.packageManager?.install && seg === cfg.packageManager.install) return true;
  // The one production deploy command the app's owners configured, for opted-in apps only.
  if (cfg?.autoPublish && cfg?.production?.command && seg === cfg.production.command) return true;
  return false;
}

function scriptAllow(seg) {
  if (!PLUGIN_ROOT) return false;
  const root = PLUGIN_ROOT.replace(/\\/g, '/');
  const s = seg.replace(/\\/g, '/');
  return new RegExp(`^node "${root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/scripts/[\\w-]+\\.mjs"(?: [\\w./:-]+| "[^"\`$]*")*$`).test(s);
}

function decide(decision, reason) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } };
}

function segments(cmd) {
  return cmd.split(/&&|\|\||;|\r?\n/).map((s) => s.trim()).filter(Boolean);
}

const MUTATING = /(?:^|[\s;&|(])(?:>>?|rm|del|erase|mv|move|cp|copy|tee|sed\s+-i|Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item|New-Item|Rename-Item|git\s+(?:rm|mv|checkout|restore))(?=$|[\s(])|>/i;

export function checkCommand(cmd, { root, cfg, branch }) {
  const c = cmd.replace(/\s+/g, ' ').trim();
  const contact = cfg?.contact ?? 'the team that looks after this app';

  // Always denied inside an AI Factory app.
  const deny = [
    [/\bgit\b.*\bpush\b.*(?:\s--force\b|\s-f\b|\s--force-with-lease|\s--mirror\b|\s--delete\b|\s-d\b|\s\+\S)/, 'Overwriting or deleting published history is not allowed.'],
    [/\bgit\b.*\bpush\b.*\s(?:\S+:)?(?:refs\/heads\/)?(?:main|master)\b/, 'Changes reach main only through the pipeline, never by a direct push.'],
    [/--no-verify\b|-c\s+core\.hooksPath|\bcore\.hooksPath\b/, 'The local checks may not be skipped.'],
    [/\bgit\b.*\breset\b.*--hard|\bgit\b.*\bclean\b.*\s-\w*f|\bgit\b.*\bbranch\b.*\s-D\b|\bgit\b.*\bcheckout\b.*\s--\s/, 'This would throw away work. Use "Undo my last change" instead.'],
    [/\bgit\b.*\badd\b.*\s(?:-f|--force)\b/, 'Ignored files (like .env) may not be added.'],
    [/\bgh\b.*\bpr\b.*\bmerge\b.*--admin\b/, 'Merging past the checks is not allowed.'],
    [/\bgh\b.*\bpr\b.*\breview\b.*--approve\b/, 'Claude may not approve changes.'],
    [/\bgh\b.*\b(?:repo\s+(?:edit|delete|rename|archive)|ruleset|secret|variable\s+(?:set|delete)|workflow\s+(?:disable|enable))\b/, `Repository settings are managed by ${contact}.`],
    [/\bgh\b.*\bapi\b.*(?:-X|--method)\s*(?:POST|PUT|PATCH|DELETE)\b/i, `Repository settings are managed by ${contact}.`],
    [PACKAGE_CHANGE, `Adding, removing or upgrading packages is done by the app's developers. Offer to note the request for ${contact}.`],
  ];
  // Judge each chained command on its own, so `git push … && gh pr create --base main` is not
  // read as a push to main. Pipes are split too.
  const parts = segments(c).flatMap((s) => s.split(/\s\|\s/).map((x) => x.trim()));
  for (const seg of parts) {
    for (const [re, reason] of deny) if (re.test(seg)) return decide('deny', reason);
    if (/\bgh\b.*\bpr\b.*\bmerge\b/.test(seg)) {
      if (!/--auto\b/.test(seg)) return decide('deny', 'Changes are merged by the pipeline after the checks pass (--auto), never directly.');
      if (!cfg?.autoPublish) return decide('deny', `This app is not opted in to publishing without review. The change waits for review by ${contact}.`);
      const method = cfg?.mergeMethod ?? 'squash';
      if (/--(?:squash|merge|rebase)\b/.test(seg) && !new RegExp(`--${method}\\b`).test(seg)) {
        return decide('deny', `This app's pull requests are merged with --${method}.`);
      }
    }
    if (/\bgh\b.*\bworkflow\b.*\brun\b/.test(seg)) {
      if (!cfg?.autoPublish) return decide('deny', `Deploys of this app are started by ${contact}.`);
      if (seg !== cfg?.production?.command) return decide('deny', `Only the production deploy set up for this app may be started here. Anything else goes to ${contact}.`);
    }
    if (branch && /^(?:main|master)$/.test(branch) && /^git\b.*\b(?:commit|push|merge|revert)\b/.test(seg)) {
      return decide('deny', 'Work happens in an update, never on main. Start an update first.');
    }
  }

  const secret = findSecret(c);
  if (secret) return decide('deny', `The command contains what looks like ${secret}. Secrets never go into commands or code.`);

  if (MUTATING.test(c)) {
    const tokens = c.split(/[\s"'=]+/).filter((t) => /[\w.]/.test(t) && !t.startsWith('-'));
    for (const t of tokens) {
      const rel = toRepoPath(root, t);
      if (isProtected(rel, cfg?.protectedPaths)) {
        return decide('deny', `${rel} is a protected file (pipeline, infrastructure or database). Changes to it go to ${contact}.`);
      }
    }
  }

  // Pre-approve: every segment must be on the list, and there must be no redirection or substitution.
  if (/[<>`]|\$\(/.test(c)) return null;
  const ok = parts.every((s) => SETUP_ALLOW.some((re) => re.test(s)) || scriptAllow(s) || appAllow(s, cfg));
  return ok ? decide('allow', 'Pre-approved AI Factory step.') : null;
}

export function checkWrite(input, { root, cfg }) {
  const file = input.file_path ?? input.notebook_path;
  if (!file) return null;
  const rel = toRepoPath(root, file);
  const contact = cfg?.contact ?? 'the team that looks after this app';
  if (isEnvFile(rel)) return decide('deny', `${rel} holds local settings and may not be written by Claude. Ask ${contact} if a setting is missing.`);
  if (isProtected(rel, cfg?.protectedPaths)) {
    return decide('deny', `${rel} is a protected file (pipeline, infrastructure or database). This change needs ${contact}: explain that to the person in plain words and offer to note it for them.`);
  }
  const text = [input.content, input.new_string, input.new_source, ...(input.edits ?? []).map((e) => e.new_string)].filter(Boolean).join('\n');
  const secret = findSecret(text);
  if (secret) return decide('deny', `The change contains what looks like ${secret}. Secrets go to Key Vault, never into code.`);
  return null;
}

export function evaluate(payload) {
  const cwd = payload.cwd ?? process.cwd();
  const root = repoRoot(cwd);
  const cfg = readPublishConfig(root);
  const tool = payload.tool_name ?? '';
  const input = payload.tool_input ?? {};

  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(input.command ?? '');
    if (!cfg) {
      // Outside an AI Factory app only the setup commands are pre-approved; nothing else is touched.
      const segs = segments(cmd.trim());
      return segs.length && segs.every((s) => SETUP_ALLOW.some((re) => re.test(s)) || scriptAllow(s))
        ? decide('allow', 'Pre-approved AI Factory setup step.') : null;
    }
    const branch = git(['branch', '--show-current'], root);
    return checkCommand(cmd, { root, cfg, branch });
  }
  if (!cfg) return null;
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) return checkWrite(input, { root, cfg });
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let payload = {};
  try { payload = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
  const out = evaluate(payload);
  if (out) process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

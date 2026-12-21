# aifactory: AI Factory for business users

> **This plugin is for non-technical business users, not developers.**
> It lets someone who owns a small AI Factory app change it, see the change, and put it live,
> by talking to Claude in plain words. They never need to know about Git, branches, pull requests,
> CI/CD, Azure or code.
>
> Developers working on the same apps use their normal tools and review flow instead. Install this
> plugin only on business users' laptops.

**Business user? Start with the guide:** [docs/customer-guide.md](docs/customer-guide.md), also as
a styled page in [docs/guide/index.html](docs/guide/index.html).

## What the business user does

They type `/aifactory:build` in the Claude desktop app, pick from a menu, and work in three steps:

1. **Start updating my app.** Claude gets the latest version and opens the app on their laptop.
2. **Show my app.** The app appears in the browser pane next to the chat, with test data. They
   say what they want changed, in their own words, and watch it change. Every change can be undone.
3. **Publish.** Claude checks the change, sends it through the app's pipeline (checks, test copy,
   smoke test, production) and says "Your change is live" when it is.

Plus **Undo** (the last change, or the last publish) and **What's going on?**

They never hear the words branch, commit, pull request, merge, CI or pipeline run.

## What the plugin does behind the scenes (for the platform team)

Claude does the GitHub work for the user: an update branch, commits, a pull request with
auto-merge, and following the deploy run until production is smoke-tested. What makes that safe
is **not** the plugin but each app's pipeline: a ruleset on `main`, a required check, `CODEOWNERS`
on the files a business user must never change, and a test → smoke test → production chain. An app
gets auto-publish only when its platform team has done the [pipeline checklist](docs/pipeline-checklist.md)
and opted it in with `.aifactory/publish.json`. Every other app's Publish opens a review instead.

The app's own rules (`AGENTS.md`, `.aifactory/build-profile.json`) still apply. The plugin reads
them and refuses, in plain words, what they don't allow, such as forms that collect personal data.

## What's in it

| Path | What |
|---|---|
| `commands/build.md` | `/aifactory:build`: the menu |
| `skills/build-mode/` | Plain-language rules and one reference file per action (setup, start, change, preview, publish, undo, status) |
| `hooks/scripts/guard.mjs` | PreToolUse guard: denies the dangerous steps and pre-approves the guided ones (see below) |
| `hooks/scripts/session-context.mjs` | Reminds Claude of build mode when a session opens in an AI Factory app |
| `scripts/` | `state`, `check-publish`, `prepare-preview` (the browser-pane launch settings), `record-publish` |
| `templates/publish.json` | The per-app opt-in file the platform team puts at `.aifactory/publish.json` |
| `docs/pipeline-checklist.md` | The GitHub settings, ruleset, CODEOWNERS and deploy workflow each opted-in app needs |

## `.aifactory/publish.json`

Set by the app's platform team; the file is protected, so the business user can't change it.

**Without changing the app's repository:** put the same settings in this plugin's repository, at
`apps/<host>/<owner>/<repo>.json` (all lowercase, e.g. `apps/github.com/contoso/expenses.json`). The
plugin uses it when the app has no `.aifactory/publish.json` of its own, matched by the app's
`origin` address. Only people who can write to the plugin's repository can change it, and every
user gets it with the next plugin update.

| Field | Default | What it does |
|---|---|---|
| `appName` | the folder name | What Claude calls the app |
| `autoPublish` | `false` | `true`: Publish merges by itself once the checks pass. Otherwise it waits for review |
| `contact` | "the team that looks after this app" | Who the user is sent to |
| `productionUrl`, `testUrl` | none | Shown to the user when it's live |
| `deployWorkflow` | none | The workflow file that deploys, e.g. `deploy.yml` |
| `production` | `{ "trigger": "merge" }` | `merge`: the run on the merge goes through test to production. `dispatch`: it only reaches test, and Publish then starts production with `gh workflow run <workflow> --ref main -f <inputs>`, e.g. `{ "trigger": "dispatch", "inputs": { "environment": "prod" } }` |
| `packageManager` | from `package.json` or the lockfile | `npm`, `pnpm` or `yarn`, when the app has more than one lockfile |
| `prepare` | `[]` | Scripts to run once after installing, e.g. `["setup:local"]` for an app that writes its own local `.env` |
| `preview.command`, `preview.port` | `<pm> run dev`, `5173` | How the preview starts, when the plugin writes the launch settings |
| `preview.launchConfig` | none | When the repository tracks its own `.claude/launch.json`: which configuration to use. Otherwise the one on `preview.port`, or the only one. That file is never edited |
| `protectedPaths` | `[]` | Extra paths that always go to review, on top of the built-in list |
| `branchPrefix` | `update/` | How the app's change branches are named, when its own flow uses something else (e.g. `change/`) |
| `mergeMethod` | `squash` | `squash`, `merge` or `rebase`: how auto-merge merges, to match the app's rules |
| `healthPath` | none | For pipelines without a smoke test: after the deploy, Publish checks `productionUrl` + this path (e.g. `/healthz`) and waits up to 5 minutes for a sleeping app to wake up |

## Who may publish without review

Only repositories with `.aifactory/publish.json` → `"autoPublish": true`, and only when no protected
file changed. Everything else still goes through the plugin's Publish, but lands as a change
waiting for review. The guard refuses `gh pr merge --auto` for apps that aren't opted in.

## Guard

Active only inside a repository with `.aifactory/publish.json`.

| Denied | Pre-approved (no prompt) |
|---|---|
| force push, push to main, commit/push while on main | `git status/fetch/pull --ff-only/switch/add/commit -m/merge origin/main/revert/push -u origin HEAD` |
| `--no-verify`, `reset --hard`, `clean -f`, `branch -D`, `add -f` | `gh pr create/view/checks/list`, `gh pr merge --auto --squash` (opted-in apps) |
| `gh pr merge` without `--auto`, `--admin`, `gh pr review --approve` | `gh run list/view/watch`, `gh auth status`, `gh repo clone` |
| repo settings, rulesets, secrets, `gh api` writes | the app's own install (`npm ci`, `pnpm install --frozen-lockfile` or `yarn install --immutable`/`--frozen-lockfile`), `npm/pnpm/yarn run <script>`, `cp .env.example .env` |
| adding, removing or upgrading packages (`npm install <pkg>`, `pnpm add`, `yarn add`, `npx`) | `npm install -g pnpm` / `yarn` (for this user, no admin) |
| `gh workflow run` other than the app's configured production command, or for apps not opted in | that configured production command (`production.trigger: dispatch`, opted-in apps) |
| writes to protected paths (`.github`, `.aifactory`, `infra`, Bicep/Terraform, migrations, `prisma`, `packages/db`, Dockerfiles and compose files at any depth, `package.json`, lockfiles, `.npmrc`, workspace files) | the plugin's own scripts |
| `.env` files, secret-shaped values in files or commands | |

Anything else falls back to Claude Code's normal permission prompt. Commands with redirects or
substitution are never pre-approved.

**This is the user experience, not the security boundary.** A user can edit files outside Claude.
The rulesets, CODEOWNERS and required checks in [docs/pipeline-checklist.md](docs/pipeline-checklist.md)
enforce the same rules on GitHub and must be in place before an app is opted in.

## Install

Your IT or platform team gives you the address of this repository. Then, in a terminal:

```powershell
claude plugin marketplace add <address of this repository>.git
claude plugin install aifactory@itm8-aifactory-build
```

Or ask Claude in the Code tab to do it for you; the guide has the exact words. For a whole team,
IT can switch the plugin on through Claude Code managed settings (`extraKnownMarketplaces` +
`enabledPlugins`), so there's no install step at all. Updates arrive with
`claude plugin marketplace update` or automatically, depending on those settings.

## Where things live

| | Where it comes from |
|---|---|
| GitHub | The app's own remote: github.com, GitHub Enterprise Cloud (`<name>.ghe.com`) or Enterprise Server. The user signs in with their own account through `gh auth login`, with your single sign-on. |
| Azure | The plugin never touches Azure. The app's own deploy workflow signs in to your tenant with OIDC and deploys there. |
| Who the user is sent to | `contact` in the app's `.aifactory/publish.json`. Without one: "the team that looks after this app". |
| Who may publish without review | Your platform team, by setting `autoPublish` in that file and doing the [pipeline checklist](docs/pipeline-checklist.md) on your GitHub. |
| Claude | The user's own Claude account under your organisation's agreement with Anthropic. |

Not supported: Azure DevOps and GitLab repositories (the plugin drives GitHub through the GitHub
CLI).

## Requirements on the laptop

Git, GitHub CLI (`gh`, signed in to the GitHub where the app lives), Node 20+, and Docker Desktop for apps with
a database. The browser-pane preview needs the Claude desktop app (Code tab). In the terminal CLI
the plugin gives a local address instead.

## Tests

```powershell
npm test
```

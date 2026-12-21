# Changelog

## 0.3.0 - 2026-12-18

- **npm, pnpm and yarn.** The plugin finds the app's package manager (publish.json, then
  `packageManager` in package.json, then the lockfile) and uses its exact install and run commands
  everywhere: setup, preview, the checks before publishing. Only that app's install is
  pre-approved. If pnpm or yarn is missing, setup adds it for this user (`npm install -g pnpm`).
- **New packages are refused**, not just prompted: `npm install <pkg>`, `pnpm add`, `yarn add`,
  `npx`. `package.json`, every lockfile, `.npmrc` and workspace files are protected.
- **Preview never ends up in a change.** If the repository tracks `.claude/launch.json`, the
  plugin uses its configuration (by `preview.launchConfig`, the preview port, or the only one) and
  never edits it. Otherwise it writes its own, excluded from git on this laptop.
- **Protected paths cover monorepos:** Dockerfiles, compose files, migrations, `prisma`,
  `packages/db` and lockfiles at any depth, plus Terraform.
- **Production by `workflow_dispatch`:** `production.trigger: "dispatch"` in publish.json. After the
  merge reaches test, Publish starts production with exactly the configured command, for opted-in
  apps only. Any other `gh workflow run` is refused.
- **`prepare`** in publish.json: app setup scripts run once after installing, e.g. `setup:local`.
- From the first business-user test: a short line as each part of a publish finishes instead of a
  long silence; Publish waits for the deploy run to appear; Undo and status keep what the person
  asked for in their own words; a plain-language way out of merge conflicts.

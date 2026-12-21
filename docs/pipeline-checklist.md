# Pipeline changes per opted-in app (the platform team does these, not the plugin)

"Platform team" is whoever runs the app's pipeline: the customer's own team, or itm8 when itm8
runs it. Everything here is the customer's GitHub and the customer's Azure tenant; nothing points
at itm8.

**What the customer needs:** GitHub (github.com, GitHub Enterprise Cloud or Enterprise Server) with
GitHub Actions, rulesets and auto-merge on private repositories (on github.com that means a paid
plan: check the current plan matrix), and a deploy workflow that signs in to their own Azure tenant
with OIDC (a federated credential on a managed identity, no stored secrets). Azure DevOps or
GitLab repositories aren't supported: the plugin drives GitHub through the GitHub CLI.

The plugin's guards run on the user's laptop and can be bypassed by anyone who edits files
outside Claude. **GitHub has to enforce the same rules.** Treat the plugin as the user
experience and the repository settings below as the real gate.

## Repository settings

| Setting | Value | Why |
|---|---|---|
| Allow auto-merge | On | `gh pr merge --auto` needs it |
| Merge method | Squash only | One clean commit per publish; Undo reverts one commit |
| Automatically delete head branches | On | No leftover `update/*` branches |

## Ruleset on `main`

- Require a pull request. **0 required approvals** for app code (this is the change from today).
- Require status checks: lint, typecheck, test, build, secret scan, dependency audit (the
  `gate / verdict` check from aifactory-code if the app has it).
- Block force pushes and deletions. No bypass actors except the platform team.
- Require review from Code Owners: **on**. That keeps the platform team's review on the protected paths below,
  because a change with no protected file needs no code-owner approval.

## CODEOWNERS (the platform team owns)

```
/.github/            @contoso/aifactory-platform
/.aifactory/         @contoso/aifactory-platform
/infra/              @contoso/aifactory-platform
*.bicep              @contoso/aifactory-platform
/drizzle/            @contoso/aifactory-platform
/src/server/db/      @contoso/aifactory-platform
/Dockerfile          @contoso/aifactory-platform
/package-lock.json   @contoso/aifactory-platform
/CODEOWNERS          @contoso/aifactory-platform
```

Keep this list and `protectedPaths` in `.aifactory/publish.json` in step.

## Deploy workflow (`deploy.yml`, on push to `main`)

Either shape works; tell the plugin which in `publish.json` → `production`:

- **Chained (`"trigger": "merge"`, recommended):** the run on the merge does all four steps below.
- **Manual production (`"trigger": "dispatch"`):** the run on the merge does steps 1–2 only, and
  production is a `workflow_dispatch` run with inputs such as `environment: prod`. The plugin
  starts it after test passes, with exactly the command built from `publish.json`, and only for
  opted-in apps. The `prod` GitHub environment should allow the `main` branch only.

1. Build the image once and deploy it to **test** (OIDC federated credential, no stored secrets).
2. **Smoke test** against test: health endpoint plus one or two key pages. Fails → stop, production
   untouched.
3. Deploy the same image to **production**. No `environment` approval for opted-in apps. Keep it
   for the rest.
4. Smoke test production. On failure, alert the platform team (the user can also run Undo).

## Opting an app in

1. Confirm it's small and non-critical: Green zone in `.aifactory/build-profile.json`, no personal
   data, a named business owner who accepts "no person reviews app changes before they go live".
2. Apply the settings, ruleset, CODEOWNERS and workflow above.
3. Add `.aifactory/publish.json` from `templates/publish.json` with `"autoPublish": true`.
4. Give each business user a GitHub seat with **write** access (not maintain/admin).

## Compliance notes

- **Audit trail:** every publish is a pull request with the user as author, the checks and the
  deployment run. Keep Actions logs and the audit log per your retention policy (NIS2, and DORA
  if the customer is a financial entity).
- **Human oversight:** auto-publish removes the human review of app code. That's acceptable only for
  apps where a wrong change has low impact. Record the business owner's acceptance.
- **Data:** the local preview uses the local test database only. Production data never comes to
  the laptop.
- **EU AI Act:** Claude writes the code, and the app itself is not an AI system unless it calls
  a model. If it does, the app's own AI Act classification applies regardless of this flow.

# Publish

Show progress as one line per stage, updated as you go:
`Checking ✓ · Publishing ✓ · Testing … · Going live`

## 1. Can it be published?

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/check-publish.mjs"
```

| `reasons` contains | Do |
|---|---|
| `no-update-in-progress` | "There's nothing new to publish." Offer *Start updating*. Stop. |
| `unsaved-changes` | Save a checkpoint (`git add -A`, `git commit -m "…"`) and run the check again. |
| `nothing-to-publish` | "Your app already matches what is live." Stop. |
| `env-file-in-change` or `secret-in-change` | Say a password or key ended up in the app. Remove it from the code, save a checkpoint, check again. Never publish it. If it was a real secret, tell the person to tell the contact so it gets replaced. |
| `protected-files-changed` | Continue, but the change goes to review (see step 4). |
| `not-an-aifactory-app`, `publish-config-invalid` | Name the contact. Stop. |

Before going on, tell the person in one sentence what will be published ("the green button and the
cost-centre column"), and whether it goes **live automatically** (`autoPublish: true`) or **to
review** (`autoPublish: false`). Ask "Publish now?" with AskUserQuestion. Publishing is an outward
action, so always get their yes.

## 2. Check it still works

Say: "Checking that everything still works…"

1. Bring in what others published meanwhile (merge, never rebase: rebasing would need a force push):
   ```
   git fetch origin
   git merge --no-edit origin/main
   ```
   On a conflict: list the files first with `git diff --name-only --diff-filter=U`, then
   `git merge --abort`, so the update is exactly as it was. Then:
   - If every conflicting file is one this update changed and none is protected, say "Someone else
     changed the same part of the app since you started. I'll fit the two together and show you
     the result before publishing." Merge again, combine both sides so neither is lost, save a
     checkpoint, open the preview, and ask them to look before you go on.
   - Otherwise say "Someone else changed the same part of the app since you started. Your changes
     are safe, but <contact> needs to fit them together." Offer to write the note. Stop.
   Never pick one side silently.
2. Run the commands in `checks` from step 1, one at a time, exactly as given (they use the app's
   own package manager). On a failure that your change caused, fix, save a checkpoint and rerun.
   Otherwise stop and explain.

## 3. Send it

Say: "Publishing your change…"

```
git push -u origin HEAD
gh pr create --base main --title "<plain summary>" --body "<what changed, in the person's words>. Published with the AI Factory build plugin."
```

## 4. Live automatically, or review

- **`autoPublish` true** (from step 1): `gh pr merge --auto --<mergeMethod> --delete-branch`, with
  `mergeMethod` from step 1 (`squash` unless the app uses another). The pipeline merges it as soon
  as the checks pass.
- **Otherwise:** don't merge. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/record-publish.mjs" <pr> - waiting-review "<their words>"`.
  Say: "Your change is waiting for review by <contact>. It goes live when they approve it. I'll show
  you where it stands whenever you ask *what's going on*." Then stop.

## 5. Watch it

Say: "It's being tested. This usually takes a few minutes; I'll tell you as each part finishes."
The waits are long and silent, so say one short line when each part ends ("The checks passed",
"The test copy works", "It's going live") instead of staying quiet.

1. `gh pr checks --watch`. If a check fails, run `gh run view <id> --log-failed` and read it:
   - **A person has to look** (the log or the pull request's comment says `needs-person`, "needs a
     person" or similar): this is not a mistake. Say "The automatic check wants a person to look at
     this change. <contact> does that; once they clear it, it goes live by itself." Record
     `waiting-review` (step 4 of *Watch it* below, with status `waiting-review`) and stop. Auto-merge
     stays on, so nothing more is needed from the person. Tell them to let <contact> know, in case
     nobody is notified automatically.
   - **The change broke something:** explain in one sentence, fix it if it's the person's change
     (save a checkpoint, `git push`, watch again).
   - **Anything else:** stop and name the contact.
2. When it has merged (`gh pr view --json state,mergeCommit`, state `MERGED`), find the deploy run
   on the merge. Some pipelines start the deploy only after another workflow has finished on main
   (a gate or CI run), so it can take 15 minutes to appear. Check once a minute, at most 20 times,
   saying "Still waiting for the deploy to start…" every few checks. Wait with `sleep 60`
   (PowerShell: `Start-Sleep 60`) between checks; it's pre-approved.
   `gh run list --workflow <production.workflow> --branch main --commit <mergeCommit.oid> --json databaseId,status,conclusion`
   Then `gh run watch <databaseId> --exit-status`.
3. **How production is reached** (`production.trigger` from step 1):
   - `merge`: that run goes through test to production. When it succeeds, the change is live.
   - `dispatch`: that run only reaches test. When it succeeds, say "The test copy works. Putting it
     live…", then run `production.command` exactly as given (it's pre-approved for this app only).
     Find that run with `gh run list --workflow <production.workflow> --branch main --event workflow_dispatch --limit 1 --json databaseId,status,conclusion,createdAt`
     (the newest one, created after your command) and `gh run watch <databaseId> --exit-status`.
     If `production.command` is null, the app's settings are incomplete: say the change is on the
     test copy and that <contact> puts it live. Record `waiting-review`. Stop.
4. If `healthPath` from step 1 is set (the pipeline has no check of its own on the live app), check
   it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-live.mjs" <productionUrl> <healthPath without the leading />`.
   It waits up to 5 minutes, because some apps sleep when nobody uses them. `ok` false: say the
   deploy finished but the app doesn't answer, name the contact, and offer Undo.
5. Record it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/record-publish.mjs" <pr> <mergeCommit> live "<their words>"`
   (or `failed`). Use what the person asked for, in their words (max 200 characters), so Undo and
   *what's going on* can find it again by what they remember.

## 6. Done

- Live: "Your change is live: <productionUrl>." Then return to a fresh start:
  `git switch main`, `git pull --ff-only origin main`.
- Deployment failed after the merge: say the live app still runs the previous version (the
  pipeline stops before production when the test copy fails), and offer **Undo the last publish**,
  which takes the change back out. If it failed in production itself, say so plainly, name the
  contact, and offer Undo.

Ask: "Want to start another update?"

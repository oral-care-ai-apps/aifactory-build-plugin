# Undo

Ask which one, if it isn't clear: **the last change** (still on the laptop) or **the last publish**
(already live).

## Undo the last change (not published yet)

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"`. Needs `work.inUpdate` and at least one entry
   in `work.checkpoints`. Otherwise say there is no change to undo.
2. Unsaved edits since the last checkpoint: save them first (`git add -A`, `git commit -m "…"`).
   Then say what will be undone (the first checkpoint's text) and undo that.
3. `git revert --no-edit HEAD`. Never use `reset --hard`: every step stays recoverable, and
   publishing squashes them anyway.
4. The preview reloads. Say: "Undone: <what>. Say *undo* again to go back one more step."

## Undo the last publish (it's live)

This goes through the same pipeline as a publish, so it takes the same few minutes.

1. Find the publish. Use `lastPublish` from the state when its `status` is `live` or `failed`.
   `lastPublish.summary` holds what the person asked for, in their words: use it to check it's the
   one they mean. Otherwise list recent ones with `gh pr list --state merged --author @me --limit 5 --json number,title,mergeCommit,mergedAt`
   and ask which one, by title and date.
2. Confirm with AskUserQuestion: "Take '<title>' back out of the live app?" This changes production,
   so always get a yes.
3. Unsaved work in an update: save a checkpoint first, so nothing is lost.
4. Start from the latest version:
   ```
   git fetch origin
   git switch -c <app.branchPrefix><yyyymmdd>-undo-<pr> origin/main
   git revert --no-edit <mergeCommit>
   ```
   On a conflict, say that later changes built on it, so it can't be taken out by itself, and
   name the contact.
5. Publish it with [publish.md](publish.md) from step 2, with the title "Undo: <original title>".
   The undo follows the same rule as the original: auto-publish only when the app allows it.
6. Record it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/record-publish.mjs" <new-pr> <merge-sha> undone <title>`.
   Say: "The previous version is live again."

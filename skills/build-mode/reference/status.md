# What's going on?

Answer in at most four short lines. Gather quietly:

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"`
2. If `lastPublish` exists and isn't `live`: `gh pr view <lastPublish.pr> --json state,reviewDecision,statusCheckRollup,url`
3. `gh run list --workflow <deployWorkflow> --branch main --limit 1 --json status,conclusion,createdAt`

Then say, in this order, only what applies:

- **Update in progress:** "You're working on an update with N changes that aren't published yet."
  List them as bullets from `work.checkpoints`, newest first, max 5.
- **Behind:** if `work.behindMain` > 0: "Others have published since you started. I'll bring that in
  when you publish."
- **Last publish:** live (with the link and when it went live), waiting for review (by whom),
  being tested, or failed (with one sentence on why).
- **Live app:** the latest deployment's state, with `productionUrl`.

End with what they can do next.

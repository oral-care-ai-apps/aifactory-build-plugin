---
description: Open the AI Factory menu - start updating your app, preview it, publish it, or undo a publish.
argument-hint: "[start | preview | publish | undo | status | setup]"
---

Read the installed plugin's [`skills/build-mode/SKILL.md`](../skills/build-mode/SKILL.md) now and
follow it for the rest of this session. The person is not a developer.

Get the state first, quietly (do not show the output):

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"
```

It prints JSON: `setup` (missing tools, sign-in), `app` (whether this folder is an AI Factory app,
and its settings from `.aifactory/publish.json` or the plugin's `apps/` folder), `work` (an update in progress, unpublished changes) and
`lastPublish`.

If `$ARGUMENTS` names an action (start, preview, publish, undo, status, setup, or the same in other
words), go straight to it. Otherwise greet the person in one line with the app's name and offer the
menu with the AskUserQuestion tool. Offer only what makes sense now:

| Situation | Options, in this order |
|---|---|
| Not set up, or not in an app folder | **Set up my laptop / open an app** |
| No update in progress | **Start updating my app**, Undo the last publish, What's going on? |
| Update in progress, nothing changed yet | **Show my app** (preview), Publish is not offered yet, Stop this update |
| Update in progress with changes | **Show my app**, **Publish my changes**, Undo my last change, What's going on? |

Then run the matching section of the skill. After each action, end with one line that tells the
person what they can do next. Example: "Describe what you want changed, or say *publish* when
you are happy."

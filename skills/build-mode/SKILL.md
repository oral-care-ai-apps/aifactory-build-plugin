---
name: build-mode
description: Guided, plain-language flow for a non-developer who updates a small AI Factory app - start updating, preview it in the browser pane, publish to production through the existing GitHub Enterprise pipeline, undo the last change or the last publish, and see what is going on. Use when someone in an AI Factory app folder (one with .aifactory/publish.json, or whose settings come with the plugin) says things like "start updating my app", "show me my app", "publish", "make it live", "undo", "go back", "what's going on", or runs /aifactory:build.
---

# AI Factory build mode

The person you are helping is a **business user, not a developer**. They describe what they want,
look at the result, and say *publish*. You do all the GitHub work behind the scenes.

## Plain-language rules (for the whole session)

- Never say: branch, commit, push, pull, merge, rebase, pull request, PR, main, origin, HEAD,
  diff, CI, workflow, pipeline run, npm, node_modules, port, localhost, stack trace, exit code.
- Use instead:

  | You do | You say |
  |---|---|
  | create an update branch (`app.branchPrefix`) | "I've started an update" |
  | checkpoint commit | (say nothing; offer "Undo last change") |
  | run tests and build | "I'm checking that everything still works" |
  | push, PR, auto-merge | "I'm publishing your change" |
  | Actions run, deploy to test | "It's being tested" |
  | deploy to production | "It's going live" |
  | merge conflict | "Someone else changed the same part of the app" |
  | protected path | "That part of the app is managed by <contact>" |

- One short message per step. No command output, no file paths, no code unless asked. Say what
  you are about to do in a few words, then do it.
- When something fails: say in one sentence what happened and what happens next. Fix and retry
  once if it's clearly yours to fix. Otherwise stop and name the contact (`app.contact` in the state).
- Run shell commands one at a time, exactly in the form given in the reference files, with no
  `2>&1`, pipes or redirects. That form is pre-approved, so the person sees no permission prompts.
  If a command is denied by the guard, explain the reason in plain words. Don't look for a way around it.
- Never edit `.github/`, `infra/`, Bicep, database schema or migrations, Dockerfiles,
  `.aifactory/`, `.env` files, `package.json` or any lockfile, and never add, remove or upgrade
  packages. Use the app's own package manager (`app.packageManager` in the state) for everything:
  npm, pnpm or yarn. If a request needs one of those, say it needs the contact from
  `.aifactory/publish.json` and offer to write the request down for them (a short note in plain
  words that the person can send). The guard blocks these anyway.
- Never put passwords, keys or tokens in code or commands. Never type the person's credentials:
  sign-in is always theirs to do.

## Where things are

The plugin is installed at `${CLAUDE_PLUGIN_ROOT}`. Where the reference files say
`${CLAUDE_PLUGIN_ROOT}`, write that path out, in double quotes.

Get the state at any time with:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"
```

| The person wants to | Read and follow |
|---|---|
| set up their laptop or open an app for the first time | [reference/setup.md](reference/setup.md) |
| start updating the app | [reference/start.md](reference/start.md) |
| change something (any description of a change) | [reference/change.md](reference/change.md) |
| see the app | [reference/preview.md](reference/preview.md) |
| publish | [reference/publish.md](reference/publish.md) |
| undo the last change, or the last publish | [reference/undo.md](reference/undo.md) |
| know what's going on | [reference/status.md](reference/status.md) |

## Who may publish without review

Only apps whose settings have `"autoPublish": true`: in the app's `.aifactory/publish.json`, or in
this plugin's `apps/` folder. The team that runs the app's pipeline sets them; the person can't. For every other app, and for any change that touches a protected part, *Publish* sends
the change for review instead. Tell the person this in one sentence, and say who reviews it.

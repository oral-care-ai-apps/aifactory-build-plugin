# Show the app (preview)

The preview runs on this laptop with test data. Nothing the person does there reaches production.

## In the Claude desktop app (browser pane)

1. Get the launch settings ready (it never changes anything that would be published):
   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/prepare-preview.mjs"
   ```
   It prints `name`, `url` and `command`. If it prints `error: "no-matching-launch-config"`, the
   app's own preview settings don't say which part to show: say so in one sentence and name the
   contact. Don't edit `.claude/launch.json` yourself.
2. Start it in the browser pane with the preview tool: `preview_start` with the `name` it printed.
   It reuses a server that is already running.
3. Wait for the page, then take a screenshot. If the page shows an error, read the server output
   (`preview_logs`, errors only), fix the cause if it's in the app's code, and try again once.
   Otherwise explain in one sentence and name the contact.
4. Say: "Your app is open on the right. It's running with test data on your laptop."

## Elsewhere (terminal Claude Code, VS Code)

There's no browser pane. Start the `command` that `prepare-preview.mjs` printed as a background
command, then give the person its `url` to open in their browser.

## Sign-in in the preview

Locally the app signs the person in as a test user (`DEV_AUTH_BYPASS` in `.env`). Never ask for or
type a real password in the preview.

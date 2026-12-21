# Set up the laptop and open an app

Goal: Git, GitHub CLI and Node are installed, the person is signed in to the GitHub where their app
lives, and the session is in the app's folder.

Assume nothing about the organisation. The app may be on github.com, on a GitHub Enterprise Cloud
host (`<name>.ghe.com`) or on the company's own GitHub Enterprise Server. The person signs in with
their own company account; whoever runs the app's pipeline decides where it deploys.

1. **Check the tools.** Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"` and read `setup`.
   - Missing `git` or `gh`: tell the person which tool is missing and ask them to install it from
     the company software portal, or with `winget install --id Git.Git` / `winget install --id GitHub.cli`.
     Wait for them to say it's done, then check again.
   - `pnpm` or `yarn` missing (the app uses it, see `app.packageManager`): it can be added for
     this person only, no admin rights needed. Say "Your app uses a different installer, so I'm
     adding it, this takes a moment," then run `npm install -g pnpm` (or `yarn`). If that fails,
     ask them to get it from the software portal or their IT team.
   - `app.needsDatabase` and no `docker`: say the preview needs Docker Desktop and ask them to
     install it from the software portal. They can still make text and layout changes without it,
     but the preview won't show any data.
2. **Sign in.** If `setup.ghSignedIn` is false, ask the person to sign in themselves. The host is
   `setup.ghHost` when the app is already on the laptop; otherwise take it from the app's link they
   give you (`github.com`, `contoso.ghe.com`, `github.contoso.com`, ...). Give them this to run in
   the terminal:

   ```powershell
   gh auth login --hostname <host> --web
   ```

   If their company signs in with single sign-on, the browser goes through it; some companies also
   need the person to authorise the GitHub CLI for their organisation on that page. Say so if the
   next step answers "not found" for an app they can open in the browser.

   It opens their browser. Never type or handle their credentials. When they say it's done, run
   `gh auth status`.
3. **Open the app.** Ask for the app's GitHub link (or its name, if they know the organisation).
   Clone it into a folder they can find:

   ```
   gh repo clone <owner>/<repo> "<home>/AI Factory apps/<repo>"
   ```

   Then move the session there. In the Claude desktop app use the change-directory tool. Elsewhere,
   ask them to open that folder in Claude.
4. **Check it's ready for guided publishing.** If `app.hasPublishConfig` is false in the state (the
   app's settings are neither in the app nor in the plugin), say: "This app isn't set up for guided
   publishing yet. Ask the team that looks after it to set it up." Then stop. Don't create
   `.aifactory/publish.json` yourself: it's protected.
5. Offer **Start updating my app**.

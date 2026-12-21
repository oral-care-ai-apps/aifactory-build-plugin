# Start updating

Say: "Getting the latest version of <app>…"

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs"`. Not set up, or `app.hasPublishConfig` false:
   go to [setup.md](setup.md).
2. **An update already in progress** (`work.inUpdate`, or `work.otherUpdates` not empty): ask
   whether to continue it ("You have unpublished changes from <date of last checkpoint>: continue
   them, or start fresh?"). To continue, `git switch <that update>` and go to step 5. To start fresh,
   leave the old update where it is. Nothing is deleted.
3. Get the latest version:
   ```
   git switch main
   git pull --ff-only origin main
   ```
4. Start the update (`app.branchPrefix` is usually `update/`; some apps use their own), named after today and a two-word slug of what they said they want, or `change`:
   ```
   git switch -c <app.branchPrefix><yyyymmdd>-<slug>
   ```
5. Get the app ready to run (skip what is already done, see `app` in the state). Use the app's
   own package manager: `app.packageManager.install` to install and `app.packageManager.run <script>`
   for scripts, exactly as given. Never `npm` for a pnpm or yarn app.
   - `app.packageManager.available` false: go to [setup.md](setup.md), step 1.
   - `app.packageManager.ambiguous`: carry on, but if the install fails, say the app's settings
     don't say which installer it uses and name the contact.
   - Install when `dependenciesInstalled` is false, or the update just got a newer version.
     Say: "Installing what the app needs, this takes a minute the first time."
   - Each script in `app.prepare`, in order, with `app.packageManager.run`. These are the app's
     own setup steps (for example one that writes the local settings file).
   - No `.env` but a `.env.example`, and `app.prepare` is empty: copy it with
     `cp .env.example .env` (PowerShell: `Copy-Item .env.example .env`). It holds local test
     settings only.
   - `needsDatabase`: run `db:up`, then `db:migrate`, then `db:seed` if that script exists. Say:
     "Starting a local test database with sample data." Production data never comes to the laptop.
6. Open the preview: follow [preview.md](preview.md).
7. Say: "Ready. Tell me what you want to change, in your own words."

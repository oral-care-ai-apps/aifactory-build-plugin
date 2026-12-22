# Change the RI&E app yourself, with Claude

You tell Claude what you want changed, in your own words. Claude makes the change, shows it to you on
your computer, and puts it live when you say so. You never deal with code, GitHub or Azure.

## One time only (about 15 minutes)

1. **GitHub.** Accept the two invitations from GitHub: one for the app (`oc.rei-audit.webapp`) and
   one for the plugin (`aifactory-build-plugin`). No e-mail? Ask your itm8 contact.
2. **Claude.** Install the Claude desktop app, sign in, and open the **Code** tab.
3. **The app on your computer.** Already done before? Skip this. Otherwise choose any folder and type:
   *"Please get the repository oral-care-ai-apps/oc.rei-audit.webapp from GitHub for me and open it."*
   When Claude asks you to sign in to GitHub, use the account that accepted the invitations.
4. **The plugin.** In the Code tab, type:
   *"Please add the Claude Code plugin marketplace
   https://github.com/oral-care-ai-apps/aifactory-build-plugin.git and install the plugin
   aifactory@itm8-aifactory-build for my user."*
5. Quit the Claude app completely and open it again, with the folder `oc.rei-audit.webapp`.

Check: typing `/aif` shows **/aifactory:build**.

## Every change

Type **`/aifactory:build`** and pick from the menu.

1. **Start updating my app.** Claude gets the latest version. The first time it also installs what
   the app needs, which takes a few minutes.
2. **Say what you want**, as you would to a colleague: *"On the practice page, make the Save button
   green."* New texts come in English, Dutch and Swedish.
3. **Show my app.** The app opens next to the chat, with test data. Not happy? Say what to change,
   or *"undo that"*.
4. **Publish.** Claude asks before it sends anything. Then it checks your change, puts it live and
   tells you when it's done, with the link to the app. No one needs to approve it. This takes
   **15 to 20 minutes**. You can keep working while you wait.

## While you wait

- **"A person has to look at this change."** Rare: only when the automatic check finds something
  serious, such as a password in the code, or can't finish. Then tell your itm8 contact. Ordinary
  changes never stop here.
- **A check failed.** Claude tells you why in one sentence and offers to fix it.
- **The app is slow to open.** It sleeps when nobody uses it and takes about a minute to wake up.

## Good to know

- **Test data only.** Never give Claude real practice, patient or personal data, not even in a file.
- **Claude will say no** to changes to sign-in, roles, the database, how the AI summary works and the app's
  setup. It explains why and can write the request for your itm8 contact.
- **Undo:** `/aifactory:build`, then **Undo the last publish**, takes your last change back out.
- **Lost?** Ask *"What's going on?"* or your itm8 contact.
- You no longer need `/aifactory-code:submit`. Use `/aifactory:build` for everything.

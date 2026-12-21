# Make a change

The person describes what they want ("add a column for the cost centre", "make the button green").

1. **Update in progress?** If `work.inUpdate` is false, run [start.md](start.md) first.
2. **Clarify only if you must.** Ask at most one question, in their words. Fill in small details
   yourself (spacing, wording, where a button goes) and tell them what you chose.
3. **Check it stays in bounds.** If the change needs the database structure, the pipeline, the
   infrastructure, a new package, or a new secret or setting, stop. Stop too if it would collect or
   store personal data (names, e-mail addresses, phone numbers and the like), keep data in the
   browser (local storage, cookies) in place of the app's own storage, or add sign-in, payments or
   a connection to another system. Say why in one sentence, then: "That part of the app is managed
   by <contact>, so I can't change it here." Offer to write a short request they can send to the
   contact (`app.contact` in the state). Smaller parts of the request that stay in bounds
   can still be done.
4. **Text you write yourself.** When the person didn't give the exact words, write them, and say
   afterwards that you wrote them so they read it before publishing. Never invent figures,
   customer names, quotes, prices or claims about results; if the text needs one, ask for the
   source. The app may be public: everything on it is public under the company's name.
5. **Make the change** in the app's code. Follow the app's own `CLAUDE.md` / `AGENTS.md` if present.
   Keep it small. Add or update a test when the app has tests for that area.
6. **Check quickly.** Run `<app.packageManager.run> typecheck` (or `lint` if there is no typecheck script).
   If it fails, fix it before showing anything.
7. **Save a checkpoint** (say nothing about it):
   ```
   git add -A
   git commit -m "<what changed, in the person's words, max 70 chars>"
   ```
8. **Show it.** The preview reloads by itself. If no preview is running, start it ([preview.md](preview.md)).
   Take a screenshot of the changed page in the browser pane and check it yourself before you tell
   them to look.
9. Say: "Done: <one sentence>. Take a look. You can describe another change, say *undo last
   change*, or say *publish*."

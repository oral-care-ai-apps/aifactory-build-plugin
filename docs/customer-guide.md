# Update your app yourself, with Claude: a guide for business users

**For:** people in your organisation who own or look after a small business app and want to change
it without waiting for a developer. You don't need to know anything about code, GitHub or Azure.

**What you get:** you tell Claude what you want changed, in your own words. You see the change on
your laptop straight away. When you're happy, you say *publish*, and a few minutes later it's live.

> **Is this for my app?** Only apps your app team has set up for it. If you're not sure, ask them.
> Everything stays in your organisation: your app's code is in **your** GitHub, it runs in **your**
> Azure, and you sign in with **your own** work account.

---

## In short

| You do | Claude does | Takes |
|---|---|---|
| Type `/aifactory:build`, choose **Start updating my app** | Gets the latest version of the app and opens it next to the chat | ½ minute |
| Say what you want changed, e.g. *"Add a column for cost centre to the expenses list"* | Makes the change and shows it in the app next to the chat | 1–2 minutes |
| Look at it. Ask for more changes, or say *undo* | Changes it again, or takes the last change back | as long as you like |
| Say **publish** and confirm | Checks the change, tries it on a test copy of the app, then puts it live | about 5 minutes |

Nothing you do reaches the live app until you say *publish* and answer **yes**.

---

## 1. Before you start (once)

### What you need

- **The Claude desktop app**, signed in with the Claude account your organisation gives you, with
  the **Code** tab.
- **Access to your app on your organisation's GitHub.** Your app team gives you this. Your GitHub
  may be github.com or your company's own GitHub address; the app's link shows which.
- **A few free tools on your laptop:** Git, GitHub CLI and Node.js. Your IT team may install them
  for you, or you get them from your company's software portal. Docker Desktop is only needed for
  apps with a database. Claude tells you if anything is missing, so you can also just start and see.

### Add the plugin

The plugin teaches Claude this way of working. There are two ways to get it:

- **Your IT team switched it on for you.** Then there's nothing to do. Check by typing `/aifactory`
  in a new Code session: you should see `/aifactory:build`.
- **Add it yourself.** Your IT or app team gives you the plugin's address: a link to your
  organisation's own copy on GitHub. Open the Claude desktop app, go to the **Code** tab, start a
  new session in any folder, and send Claude this message, with that link filled in:

  > Please add the Claude Code plugin marketplace `<the plugin address you were given>` and install
  > the plugin `aifactory@itm8-aifactory-build` for my user.

  Claude may ask you to allow a command or two. Then close the session and start a new one: the
  plugin loads when a session starts.

### Sign in to GitHub and get your app

In a new Code session, type `/aifactory:build`. The first time, Claude helps you:

1. **Sign in to your GitHub.** Claude gives you one line to run and your browser opens. You sign in
   there yourself, with your normal work sign-in. If your company asks you to approve the GitHub
   CLI for your organisation, do that on the same page. Claude never sees or types your password.
2. **Get your app.** Give Claude the app's GitHub link, which your app team can send you. It copies
   the app to a folder called **AI Factory apps** in your home folder.
3. **Open that folder.** Next time, start your Code session in your app's folder.

---

## 2. Every time: three steps

Open the Claude desktop app, **Code** tab, new session in your app's folder, and type:

```
/aifactory:build
```

You get a short menu. Claude only offers what makes sense right now.

### Step 1: Start updating my app

Choose **Start updating my app**. Claude gets the newest version of the app, so you never work on
an old copy, and opens it in the **browser pane** to the right of the chat.

That copy runs only on your laptop, with test data. Nobody else sees it, and your real data never
comes to your laptop.

### Step 2: Show my app, and change it

Tell Claude what you want, in your own words. Good examples:

- *"Change the welcome text on the start page to …"*
- *"Add a column for cost centre to the expenses list."*
- *"Make the save button green and move it to the right."*
- *"Sort the list by date, newest first."*

Claude makes the change and the app next to the chat updates. Look at it, and keep going:

- **More changes:** just say them.
- **Don't like it:** say *undo*. Every change can be taken back, one step at a time.
- **Not sure where things stand:** choose **What's going on?** in the menu.

You can stop at any time and come back another day. Claude asks if you want to carry on where
you left off.

### Step 3: Publish

Say **publish**. Claude tells you what will go live and asks you to confirm. Then you see:

**Checking ✓ · Publishing ✓ · Testing ✓ · Going live ✓**

and finally: **"Your change is live: https://…"**. It usually takes about five minutes.

### Changed your mind after publishing?

Type `/aifactory:build` and choose **Undo the last publish**. The previous version goes back live
the same safe way, in about the same time.

---

## 3. What happens when you press publish

You don't need to know this to use it, but it's why you can't break the live app by accident.

```mermaid
flowchart LR
  A["You: publish"] --> B["Checks on your laptop<br/>(does everything still work?)"]
  B --> C["Your organisation's checks<br/>(on your GitHub)"]
  C --> D["Test copy of the app<br/>+ automatic smoke test"]
  D --> E["Live app<br/>+ automatic smoke test"]
  E --> F["Claude: your change is live"]
```

1. **Checks on your laptop.** Claude makes sure the app still builds and its automatic tests pass.
2. **Your organisation's checks.** Your change goes to your app on your GitHub, where the same
   checks run again. If one fails, nothing goes live, and Claude tells you in plain words what to do.
3. **Test copy.** The change goes to a test copy of the app in your Azure first, and an automatic
   smoke test opens it. If it doesn't answer, the live app is left alone.
4. **Live.** Only then does the same version go to the live app, and the smoke test runs again.

Your app team decides how this works for your app, and some apps send your change to them for a
review before it goes live. Everything is recorded on your GitHub: who changed what, when, and
which version is live, so any publish can be rolled back.

---

## 4. What Claude will say no to

Some things are not for this way of working, and Claude will tell you why and suggest another way.
For example:

| You ask for | Claude says | Why |
|---|---|---|
| A form that collects names, e-mail addresses or other personal data | Asks your app team first | Personal data needs a proper place to be stored and approval (GDPR) |
| "Save it in the browser for now" | No | Data saved in one person's browser never reaches your organisation |
| A login, payments or a connection to another system | Asks your app team | That's development work, not a change you make yourself |
| Made-up figures, customer names or quotes | Asks you for the source | You publish it under your organisation's name |
| Changes to how the app is deployed or secured | No, these files are locked | Only your app team changes them |

If you're not sure whether something is allowed, just ask Claude. It will tell you before it
changes anything.

---

## 5. Good to know

- **You're the one publishing.** Claude writes text for you when you ask. Read it before you say
  *publish*. Claude says when it wrote the wording itself, and asks you for a source instead of
  making up figures, names or quotes.
- **Your changes are only on your laptop until you publish.** Closing the session doesn't lose
  them: next time, Claude asks whether to continue.
- **Where your data goes.** The app's code stays in your GitHub and the app runs in your Azure.
  Claude reads the parts of the code it needs and what you write in the chat; that is handled
  under your organisation's agreement for Claude. Test data on your laptop is never real data.
- **Don't paste passwords, keys or personal data** into the chat. Claude refuses to put anything
  that looks like a password or key into the app.

### If something goes wrong

| You see | Do this |
|---|---|
| "This app isn't set up for guided publishing yet" | Ask your app team to set it up |
| A tool is missing | Ask your IT team, or install it from your software portal, then tell Claude "done" |
| Claude can't find your app after you signed in | Check you can open the app's link in your browser. If you can, approve the GitHub CLI for your organisation on GitHub, or ask your IT team |
| A check failed when publishing | Claude explains it. Often it can fix it; otherwise it names who to ask |
| The app next to the chat is blank | Say *show my app* again |
| Anything else | Choose **What's going on?**, or contact your app team |

---

## Help

**Your app team** sets your app up for this, gives you access and helps when you're stuck. Claude
names them when it can't go further.

*The plugin is made by itm8 as part of AI Factory.*

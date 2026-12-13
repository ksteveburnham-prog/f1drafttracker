# Running the draft in Slack

The bot handles the weekly draft: each player announces an active constructor, then picks drivers from a list when it's their turn. It uses the same rules and database checks as the website, so you can mix the two in one draft.

For the live season it runs on an always-on host: see `docs/hosting.md`. The rest of this page is for running it on this Mac.

It runs on this Mac, next to the local database. It connects out to Slack (Socket Mode), so nothing is hosted or deployed. **It only works while the Mac is awake, the local database is up and `npm run slack` is running.**

## One-time setup

You need permission to add apps to your Slack workspace, and Node 22 or later.

To reuse the existing F1 Tracker app, follow "Using the existing F1 Tracker app" below in place of steps 1–3.

1. Open https://api.slack.com/apps and choose **Create New App → From a manifest**. Pick your workspace, choose JSON, paste in the contents of `slack/manifest.json`, and create the app.
2. On **Basic Information**, under **App-Level Tokens**, choose **Generate Token and Scopes**. Add the `connections:write` scope and generate it. Copy the token, which starts with `xapp-`.
3. On **Install App**, install it to your workspace. Copy the **Bot User OAuth Token**, which starts with `xoxb-`.
4. Copy the example settings file, then open `.env.slack` and paste in both tokens:

```bash
cp slack/env.example .env.slack
```

`.env.slack` is git-ignored. Don't paste the tokens anywhere else, including chat: anyone who has them can post as the bot.

5. If you set up the local database before the bot was added, add its tables. This keeps your data, and it's also how you pick up later database changes:

```bash
supabase migration up
```

6. Start the bot:

```bash
npm run slack
```

### Using the existing F1 Tracker app

The 2026 app posts results through this Slack app's incoming webhook. Add to the app; don't paste `slack/manifest.json` over its manifest, because that would remove the webhook.

1. Open the app at https://api.slack.com/apps.
2. **Socket Mode:** turn on **Enable Socket Mode**. Slack asks you to generate an app-level token with `connections:write`. Copy it (`xapp-`).
3. **Interactivity & Shortcuts:** turn it on.
4. **Slash Commands:** create `/draft`, with the description "Start or show the weekly draft" and the usage hint `[start | join | leave | help]`.
5. **OAuth & Permissions → Bot Token Scopes:** add `chat:write`, `chat:write.public`, `im:write` and `commands` (it may already be there). Leave `incoming-webhook` alone.
6. **App Home → Show Tabs:** turn on the **Messages Tab**.
7. **Install App:** reinstall to the workspace. If Slack asks for a channel, that's for the webhook, so choose the one results go to now. Copy the **Bot User OAuth Token** (`xoxb-`).

Don't delete any webhook on the **Incoming Webhooks** page: the 2026 results post uses it.

## Each race week

1. The first time only, each player types `/draft join` and picks their name.
2. The commissioner (Steve) types `/draft start` in the channel, or presses **Start draft** on the website. The board for the next race goes up, and each player gets a private message asking for their active constructor.
3. When all three have announced, the board opens and the first player gets a driver list. Cars from their active constructor are at the top, and drivers already taken aren't listed.
4. They choose, press **Lock in** and confirm. With back-to-back picks they get two lists and can fill in both, or just the first. The board updates and the next player gets their message.

| Command | What it does |
|---|---|
| `/draft start` | Starts the next race's draft and posts its board (commissioner only) |
| `/draft` | Moves the board to the bottom of the channel, once the draft has started |
| `/draft join` | Links your Slack account to a player |
| `/draft leave` | Removes the link |
| `/draft help` | Lists these |

In a private channel, add the app first with `/invite`.

## Good to know

- **Starting on the website:** the board goes to the channel the last one was in. If the bot hasn't posted a board before, type `/draft` in the channel you want.
- **Commissioner:** Slack checks the account that joined as Steve. The website has no login, so there it goes by the **I am…** picker.
- **Undo** is on the website only. The bot notices and asks the right player again.
- **The lock** is the same one the website uses. At the lock the open question closes and missing picks score 0. The bot never picks for anyone.
- **No reminders.** Players get one message when it's their turn.
- **Who's who** is on trust: anyone in the workspace can claim a free player with `/draft join`, so have all three join before the first draft. Once claimed, a name can't be taken by someone else.
- **If the bot was off**, start it again. It catches up with anything that changed on the website.
- **The board shows why someone picks first** ("lowest score at China"), which gives away the last result. The website's spoiler shield doesn't reach Slack.
- `npm run db:reset` also clears who has joined. `seed:demo` and `seed:clean` keep that, but the bot forgets its old boards, so type `/draft` again.

## How it's built

| File | What it does |
|---|---|
| `slack/view.ts` | Works out where a race's draft stands, through `src/rules` |
| `slack/blocks.ts` | Every message, as Block Kit |
| `slack/bot.ts` | Checks and saves each click, then updates every message to match the database |
| `slack/app.ts` | Connects the bot to Slack through Bolt |
| `slack/store.ts` | Local database access |
| `slack/main.ts` | `npm run slack` |

Picks and announcements are saved with the same public key the website uses, so the database's own checks (lock, board open, right player) still apply. The bot's two tables, `slack_links` and `slack_messages`, can't be read by the website.

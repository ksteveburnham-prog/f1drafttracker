# Hosting the 2027 season

| Part | Where |
|---|---|
| Website | Its own Vercel project, built from branch `season-2027` |
| Database and sign-in | Its own Supabase project (not the 2026 one) |
| Slack bot | An always-on container host, using the `Dockerfile` |

Live since 2026-12-12 at https://f1drafttracker-2027.vercel.app (Vercel project `f1drafttracker-2027`, Supabase project `f1-draft-2027`, ref `wwtrgmjeqmcdcwinhxnc`).

The hosted tables were made from the migrations combined, up to `20270106000000`, then compared with the local database: structure, rules and base data matched. Don't re-run those files there.

Supabase pauses a free project after about a week with little activity, and emails a warning first. Resume it from the dashboard within 90 days. The always-on bot should keep it active.

The 2026 project was paused on 2026-12-12 and can be resumed until about 2027-03-12. Its data is also saved in `backups/2026` on Steve's Mac (not in git).

Anyone with the link can look. Only the three players can change anything, and only Steve can start a draft. The database enforces this (`20270106000000_sign_in.sql`).

## Publishing a change

`vercel.json` turns off automatic deployment for `season-2027`, so a push doesn't change the live site. Publishing is a separate, deliberate step. The Vercel project needs:

| Setting | Value |
|---|---|
| `VITE_SUPABASE_URL` | The 2027 project's URL |
| `VITE_SUPABASE_ANON_KEY` | Its publishable key |
| `VITE_SEASON` | `2027`. Without it, the app refuses any database that isn't local |

Apply new files in `supabase/migrations` to the hosted database before publishing code that needs them.

## Sign-in (one-time, in the Supabase dashboard)

1. **Authentication → URL Configuration:** set the Site URL to the live website address.
2. **Authentication → SMTP Settings:** add an email-sending login. Supabase's built-in email only reaches members of the Supabase account, so Trevor and Christine get nothing without this.
3. **Authentication → Users → Add user:** add each player's address, with auto-confirm on.
4. **Authentication → Sign In / Providers:** turn off "Allow new users to sign up".
5. Match each address to a player in the SQL editor, in lower case. Never commit addresses:

```sql
insert into player_logins (player_id, email)
select id, 'their-address' from players where name = 'Trevor';
```

On the local stack, `npm run logins:local` does all of this with made-up addresses. Read the emails at http://localhost:54324.

## The Slack bot

Any host that runs a container all the time works. It needs no public address. Set these in the host's own secrets page:

| Setting | Value |
|---|---|
| `SLACK_BOT_TOKEN`, `SLACK_APP_TOKEN` | As in `.env.slack` |
| `BOT_SUPABASE_URL` | The 2027 project's URL |
| `BOT_SUPABASE_SERVICE_KEY` | Its secret key. It can change anything, so it only ever goes here |

Run **one** copy. Stop the one on the Mac first: with two connected, Slack sends each click to only one of them.

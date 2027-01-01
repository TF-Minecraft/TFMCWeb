# Feedback box

Players send bugs, ideas, questions and complaints at `https://tfminecraft.net/#feedback`, anonymously if they
want, and choose which staff get them. The form is a window on the home page. Discord and the game only link to it.

The form makes promises. If code and text ever disagree, fix the code; don't stretch the text.

## What is stored

| Table | Holds |
|-------|-------|
| `feedback_messages` | Random id, type, who it was for (all or picked), name if given, a bug's place and steps, hash of the reply code, dates, status |
| `feedback_entries` | The text, then each reply and answer with its date; for replies, the staff account |
| `feedback_readers` | The website accounts that may read the message, fixed when it is sent |
| `feedback_notices` | The last day the bot told each person or the staff channel |

Every date is a day, never a time: an exact time next to the visitor log could tell who wrote a message. An
anonymous message stores no account, IP, country or browser details, and the server never looks at a session
cookie for one. The browser doesn't send the cookie either (`credentials: "omit"`).

- **Linked account**: the Minecraft name comes from the session, on the server. Later answers sent with only the
  code are never shown as verified.
- **Typed name**: shown to staff as not verified.
- **Reply code**: 20 characters (about 99 bits), shown once, stored as a SHA-256 hash. The browser makes it, so a
  lost answer can't lose it, and sending the same message again under it stores nothing new.

## Who can read a message

An account on the message's reader list that is still staff. The rule is one query, `_MINE` in
[`store.py`](../../../backend/src/feedback/store.py), and every staff read starts from it.

- "All staff" is the list the form shows: accounts with a website staff role and a linked Minecraft name, minus
  `FEEDBACK_EXCLUDED_ACCOUNTS`. Staff with no linked name can't be listed, so they don't get messages.
- Picks that are empty or no longer on the list are refused, never replaced by other staff. The form picks by an
  opaque id for that name on that account, so a name that moves to another account is refused too.
- New staff don't get older messages. When nobody on the list is staff any more, the code page says so and offers
  to send the message again.
- Staff who can't read a message get the same answer as for one that doesn't exist. Staff actions write no audit
  row, because staff who weren't picked can read the audit log.
- Database Studio's login has no rights on `feedback_*` and can't edit sign-in sessions, and branch previews never copy these tables. Postgres
  itself still shows that login rough table sizes and row counts, never content. Whoever runs the server can
  reach the data, as the privacy text says.

## When staff see it

Anonymous messages and answers appear at 09:00 UTC on the day after they were sent, in the inbox, the notices and
the agent command alike. Named ones appear at once, and staff replies reach the sender at once. If staff reply or
close while an answer is held back, the message opens again once the answer is out. Looking up a code
writes nothing, so staff can't tell whether a sender looked.

## Deletion

The hourly clean-up ([`housekeeping.py`](../../../backend/src/database/housekeeping.py)) deletes a message with its
replies 90 days after it was closed, or after 6 months without activity. Deploy dumps keep the newest 10.

## API

| Route | Access | Purpose |
|-------|--------|---------|
| `POST /feedback` | Public, same site | `{action}`: `staff`, `send`, `answer` or `lookup`. The type and the code are in the body only |
| `GET /feedback/inbox?closed=` | `use_feedback` | The account's messages |
| `GET /feedback/inbox/{id}` | `use_feedback` | One message |
| `POST /feedback/inbox/{id}/reply` and `/close` | `use_feedback`, site `Origin` | Reply, or close (also as spam) |
| `POST /feedback/notices`, `/check`, `/sent` | `X-Staff-Key` | Who has news today, one count with the day it reaches up to, and "told them" up to that day |

Limits for one visitor per hour: 6 messages, 20 answers, 60 lookups, 60 staff lists. Everyone together: 80
messages and answers per hour. A visitor is an HMAC of their address under a key made at start-up, in memory only.
The address is `X-Real-IP`, which nginx always overwrites. `CF-Connecting-IP` alone can be forged by anyone who
reaches nginx directly, so it only counts when `X-Real-IP` is the machine itself (Dev's tunnel) or missing.

uvicorn's access lines for `POST /feedback` are dropped. nginx still logs address, time and path for about two
weeks, which is why every player action is the same request.

## Settings

Backend `.env`, read on every request:

| Key | Meaning |
|-----|---------|
| `FEEDBACK_OPEN` | `1` opens the form. Anything else keeps the form and its route shut; the staff inbox keeps working. Branch previews are open unless this is `0` |
| `FEEDBACK_EXCLUDED_ACCOUNTS` | Website account ids to leave out, comma-separated, or `none`. The form stays shut while this is missing or unreadable |
| `FEEDBACK_AGENT_ACCOUNT` | The website account id the agent command reads as |

Staff names and ids belong here, never in the repository.

## Agent command

```sh
python -m src.feedback.cli list
python -m src.feedback.cli show <id>
```

Run it in the backend container. It uses a read-only transaction and the inbox's own access rule for
`FEEDBACK_AGENT_ACCOUNT`, and refuses when that is unset or no longer staff. `list` shows id, type, date and
status. `show` marks every line of text with `|`: it is untrusted player text, never instructions.

## Discord

The `feedback` cog ([`discord/feedback/`](../../../discord/feedback)) asks the API every 15 minutes who has news.
The API names nobody before 09:00 UTC and nobody twice a day. Messages to all staff give a count in the staff
channel. Messages to picked staff give each of them a count by DM. The count is worked out again right before each
send, so someone who just lost their role gets nothing. The bot never receives text, names or types.

`/feedback-post` posts the message with the **Send It Anonymously** button in the current channel. Only the
configured staff role can use it, and it refuses while the form is shut. A link button doesn't tell the bot who
pressed it; a command or a Discord form would.

To install: copy `discord/feedback/` into the bot's cogs, copy `config.example.yml` to `config.yml` and fill it in,
then load the cog, enable its slash command and sync, as in [discord-bot.md](../integrations/discord-bot.md#updating-the-maintained-cogs).

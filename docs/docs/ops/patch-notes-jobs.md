# Patch note host jobs

Four systemd units on the TF server feed the patch notes on `www.tfminecraft.net`. They call www's API on
`127.0.0.1:8000` with the staff key from `/etc/tfmc/patchnotes.env` (root, mode 600, `STAFF_KEY` and
`API_BASE_URL`), and run a root-owned copy of
[`backend/src/patchnotes`](../../../backend/src/patchnotes), never the
site checkout.

| Unit | Runs | As | Sees |
| --- | --- | --- | --- |
| `tfmc-patchnotes-watch.timer` | `patchnotes.watch_plugins --once` every ten minutes | throwaway user (`DynamicUser`) | Main's `plugins` folder, read-only; state in `/var/lib/tfmc-patchnotes/` |
| tfmc-patchnotes-capture.timer | watch_plugins --capture every two minutes | tfmc-patchnotes-recorder | Main plugins and latest.log read-only, private startup records, no network |
| `tfmc-patchnotes-weekly.timer` | `patchnotes.weekly_run` every ten minutes, offset by five | throwaway user | private startup records and website deploy log, read-only |
| `tfmc-patchnotes-rewrite.service` | `patchnotes.rewrite_worker`, always on | root | the Claude and Codex CLIs, the Codex login and Main's `Backups` (read-only) in `/root`; no `/home`, no Docker. Claude itself runs as `tfmc-patchnotes`, which cannot enter `/root` |

The watcher holds `CAP_DAC_READ_SEARCH` because some plugin files are `amp`'s and mode 600, so it can read any file
it can see. Its `/home` holds only the plugin folders and its `/var/lib` only its own state; the rest of the system is
read-only, with `/etc/shadow`, `/etc/ssh`, `/etc/ssl/private`, `/etc/tfmc`, the Docker socket and the logs hidden. The
recorder uses the same read capability. The weekly job only needs group read access to the records. Both time out after 30 minutes. The rewrite worker
stays root because the Codex login it uses belongs to root.

## Writers

The rewrite worker tries the writers in `PATCHNOTES_WRITERS` in order and uses the first that returns a usable answer.
The default is `claude:claude-opus-5-5,claude:claude-sonnet-5-5,codex:gpt-6.1-sol`. A writer that is not installed, not
signed in, out of usage or too slow is skipped, so the post is still written when one subscription ends. The journal
names the writer of each job and why earlier ones failed.

The weekly post is written in three passes by the same writer: a draft, a better version (what is missing, the reasons,
how it reads) and a check of every line. `number_check.py` gives the check each `Old --> New` that no change in the facts
or notes shows; those still there at the end are listed for staff in the review. In the check Claude may also
read Main's gameplay configs from the closing startup. The weekly job keeps
them in `/var/lib/private/tfmc-patchnotes-configs/<week>`, so neither the worker nor Codex sees the backups.
`config_pack.py` lists which plugin folders, and leaves out discoveries, lore, player data and logins. If a later pass
fails or time is short, the version before it is used. The Friday run has 45 minutes, a run from Discord 14. The facts include the descriptions of the commits behind each plugin update,
without review rounds, hidden features or staff work.

The post opens with a short hello and ends with a sign-off, with one or two jokes that a fact or note must back up. It
wishes players well for at most one holiday. `compose.py` holds the list (`_holidays`) and picks the most celebrated one
from the post's Friday to the Thursday after it. Another one in those days moves to the next post only if that post has
none of its own and the day was at most three days before its Friday. Otherwise it is not mentioned. Country holidays are for countries with at least 10 players on
Main in 90 days, and leave out remembrance, political and contested days. April Fools is left to staff.

- **Claude:** `npm install -g --prefix /usr/local @anthropic-ai/claude-code@<version>` as root, and `/etc/tfmc/patchnotes-claude.env`
  (root, mode 600) with `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token`, which lasts a year, or
  `PATCHNOTES_ANTHROPIC_API_KEY` from the Console. Remove the file and restart the worker to stop using it. It runs
  with no tools and an empty home.
- **Who Claude answers:** it runs on one person's own login, so it only writes the Friday post and answers
  `PATCHNOTES_CLAUDE_OWNER`, that person's Discord id, in the same file. The bot sends the id of whoever pressed Deny
  or ran a command. Everyone else's rewrites, and those from the website, go to Codex.
- **Out of usage on Friday:** when Claude hits its limit, the post waits and is tried again every hour until 15:15.
  After that Codex writes it. Staff can stop waiting with `/patchnotes write-post`. The review says who wrote the post.
- **Codex:** root's Codex login.

`PATCHNOTES_HIDDEN_WORDS` in `/etc/tfmc/patchnotes.env` is a comma-separated list of names players must not learn, kept
on the host because this repository is public. Files, entries and commits named after one are left out of the facts, and
any line of a post or rewrite that still names one is dropped. Commit descriptions and configs that contain one are left
out too, and without the list neither is used at all. A space or `_` in a name also matches `-` or
nothing.

www needs the same list in `backend/.env`: the website then leaves out every line that names one, also older lines, and
automatic lines that do are never stored. Change both lists together, then restart the rewrite worker and the backend.
Pushes with a subject that says hidden, secret or dev-only are never stored. Skins players submit are left out of
everything.

Staff notes are lines written for players when a change ships. The writer puts every one in the post. When the configs
end the week on another number, that final number is used and the note only gives the reason. Staff add them with
`/patchnotes note` in Discord, or on the host:

```bash
ps-compose main exec -T backend python -m src.patchnotes.player_note add --author staff "Horses run faster."
ps-compose main exec -T backend python -m src.patchnotes.player_note list
```

`PATCHNOTES_CLAUDE_EFFORT` (default `high`) and `PATCHNOTES_CODEX_EFFORT` (default `low`) set how hard they think.

## Updating the code

The copies live in `/usr/local/lib/tfmc-patchnotes/<commit>/patchnotes/`, and `current` points at the one in use.
`site-deploy` installs a new copy after a www deploy that changes `backend/src/patchnotes/`. By hand:

```bash
sudo tfmc-patchnotes-update <full commit on main>
```

[`tfmc-patchnotes-update`](../../../scripts/patchnotes-update.py)
refuses commits that are not on `main` or have no passing **Build**, and commits that change the updater or any of
the five unit files: install those by hand as below. It downloads the package's modules from GitHub (tests are left
out; any other file or folder in the package is refused), restarts the rewrite worker and needs it to stay up with the
same process for 20 seconds. Otherwise it puts the previous copy back, or stops the worker if there was none. The
timers pick up the new copy on their next run. It keeps the five newest copies and logs to
`/var/log/tfmc-patchnotes-update.log`; `site-deploy` also records a failed update in its own log.

## Startup history

Create the system group tfmc-patchnotes-records and a non-login system user
tfmc-patchnotes-recorder with that primary group before installing the capture service and timer.
Only the weekly job should share the group. Verify that the deploy log is readable by the weekly user.
Keep the Main log clock in UTC. The recorder accepts a completed startup for 15 minutes.
It keeps ten weeks of private compressed records. A pack counts when Main sends its parts to a player.
Use player notes for the visible effects of a pack, event or build. Reloads appear at the next restart.

### Upgrading from backup collection

Stage the recorder independently from the worker package. From a verified checkout of
the approved release, install a root-owned copy for capture only. Leave the existing
weekly unit, timer and current package pointer unchanged during baseline collection.

~~~bash
install -d -m 755 /usr/local/lib/tfmc-patchnotes/recorder/patchnotes
install -m 644 backend/src/patchnotes/*.py /usr/local/lib/tfmc-patchnotes/recorder/patchnotes/
install -m 644 scripts/tfmc-patchnotes-capture.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now tfmc-patchnotes-capture.timer
~~~

Verify the journal and the owner, group and mode of the first record. Keep the old
collector active through two Friday boundaries. Before switching, run a private dry run
using the recorder package and the weekly service sandbox. Supply the new weekly unit
as a transient test under a different name with the recorder PYTHONPATH and --dry-run,
with stdout redirected to a private file. Verify both boundaries and any staff warnings.

Between Friday runs, stop the weekly timer and wait for its service to finish.
Back up the installed weekly unit and record the old current target. Install the new
weekly unit, reload systemd, then run the updater for the approved release. Verify
the package target and worker before enabling the weekly timer again. If the updater
fails, restore the previous unit and reload systemd. Verify that the matching old
package is active before restarting the timer. Leave the timer off if they disagree.
The recorder remains independent throughout.
A missing boundary fails the unit and requires staff investigation. Never substitute a later startup.
An offline dry run must stay private. Sending facts queues the writer immediately.

## Rolling back weekly posts

Once a post has technical notes, keep the backend that understands both website lists.
An older backend can overwrite the approval and undo snapshots without those notes.
Before reverting that backend, pause the worker and weekly timer, block staff writes
(including bot approvals), and back up the post table. Keep updates read-only until
the compatible backend is restored. Verify the last published and previous versions
before enabling writes. After updating the cog, an Approve click on an old preview will refuse the
approval and post the current draft if its revision has no controls yet.
Read the replacement before approving it.

## Installing

From a TFMCWeb checkout, as root:

```bash
install -m 600 /dev/null /etc/tfmc/patchnotes.env   # then set STAFF_KEY=..., API_BASE_URL=... and PATCHNOTES_HIDDEN_WORDS=...
useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin tfmc-patchnotes
install -m 600 /dev/null /etc/tfmc/patchnotes-claude.env   # then set CLAUDE_CODE_OAUTH_TOKEN=... and PATCHNOTES_CLAUDE_OWNER=...
npm install -g --prefix /usr/local @anthropic-ai/claude-code@<version>
install -m 755 scripts/patchnotes-update.py /usr/local/sbin/tfmc-patchnotes-update
cp scripts/tfmc-patchnotes-*.service scripts/tfmc-patchnotes-*.timer /etc/systemd/system/
systemctl daemon-reload
tfmc-patchnotes-update <full commit on main>
systemctl enable --now tfmc-patchnotes-rewrite tfmc-patchnotes-watch.timer tfmc-patchnotes-weekly.timer
systemctl start tfmc-patchnotes-watch tfmc-patchnotes-weekly   # one run of each, to check
```

The account that runs `site-deploy` needs `NOPASSWD` sudo for `/usr/local/sbin/tfmc-patchnotes-update`. After a
change to the updater or a unit, repeat the `install`/`cp` lines and `systemctl daemon-reload` before updating.

Check them with `systemctl list-timers 'tfmc-patchnotes-*'` and `journalctl -u 'tfmc-patchnotes-*'`.

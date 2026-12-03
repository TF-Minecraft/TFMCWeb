-- The weekly Reddit server ad. Staff edit it in the panel. Each week the Discord
-- bot opens a run; staff post from the posting page (/reddit-post) and save the
-- post links there, and the bot reports progress and the links in #bot-feed.

CREATE TABLE reddit_ad (
    id boolean PRIMARY KEY DEFAULT true CHECK (id),
    enabled boolean NOT NULL DEFAULT true,
    title text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(title) <= 300),
    body text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(body) <= 40000),
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by text COLLATE "C" NOT NULL DEFAULT ''
);

CREATE TABLE reddit_ad_subreddits (
    name text COLLATE "C" PRIMARY KEY CHECK (name ~ '^[A-Za-z0-9_]{2,21}$'),
    position integer NOT NULL,
    -- Empty: use the ad's title / text. Some subreddits want their own title format or no links.
    title text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(title) <= 300),
    body text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(body) <= 40000),
    flair text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(flair) <= 64),
    -- Text-only subreddits get no images.
    images boolean NOT NULL DEFAULT true,
    post_url text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(post_url) <= 500),
    posted_at timestamptz
);
CREATE UNIQUE INDEX reddit_ad_subreddits_lower_name ON reddit_ad_subreddits (lower(name));

CREATE TABLE reddit_ad_images (
    id bigserial PRIMARY KEY,
    filename text COLLATE "C" NOT NULL CHECK (length(filename) BETWEEN 1 AND 100),
    content_type text COLLATE "C" NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/gif', 'image/webp')),
    data bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One week's posting. Only one run is open at a time.
CREATE TABLE reddit_ad_runs (
    id text COLLATE "C" PRIMARY KEY CHECK (id ~ '^[a-f0-9]{12}$'),
    status text COLLATE "C" NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'skipped', 'replaced')),
    started_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    skipped_by text COLLATE "C" NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX reddit_ad_runs_one_open ON reddit_ad_runs ((true)) WHERE status = 'open';

-- The subreddits a run covers, who is posting each, and the link once posted.
CREATE TABLE reddit_ad_run_posts (
    run_id text COLLATE "C" NOT NULL REFERENCES reddit_ad_runs (id) ON DELETE CASCADE,
    subreddit text COLLATE "C" NOT NULL,
    position integer NOT NULL,
    claimed_by text COLLATE "C" NOT NULL DEFAULT '',
    claimed_at timestamptz,
    post_url text COLLATE "C" NOT NULL DEFAULT '',
    posted_by text COLLATE "C" NOT NULL DEFAULT '',
    posted_at timestamptz,
    PRIMARY KEY (run_id, subreddit)
);

-- Personal posting-page links the bot hands out; only the hash is kept.
CREATE TABLE reddit_ad_access (
    token_hash text COLLATE "C" PRIMARY KEY,
    run_id text COLLATE "C" NOT NULL REFERENCES reddit_ad_runs (id) ON DELETE CASCADE,
    discord_user_id text COLLATE "C" NOT NULL CHECK (discord_user_id ~ '^[0-9]{1,20}$'),
    name text COLLATE "C" NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
    expires_at timestamptz NOT NULL
);

-- The ad as it was last posted (December 2026). The images are added after deploy.
INSERT INTO reddit_ad (id, title, body) VALUES (true, 'TFMC [Roleplay] {Vanilla+} {Whitelist} {Medieval} {Fantasy} {Steampunk} {1.21.10}', 'TFMC is a **vanilla** Minecraft roleplay server built for players who want their choices to matter. **No mods required**. Just join, roleplay, and change the world.

**What to Expect:**

* **Medieval-Fantasy-Steampunk** hybrid theme.
* A fresh world with nations, politics, and war.
* Custom map with immersive terrain and 1000+ block build height.
* Custom mobs, dungeons, gear, and **spells / magic**.
* MMO-style progression, world events, and evolving lore.
* Roleplay-focused systems with real consequences.
* **Custom vehicle plugin unlike anything else in Minecraft** \- planes, ships, trains, and more.
* A welcoming, friendly, and diverse community.
* Four past seasons and over 5 years of Staff experience.
* Custom resource pack, vanilla compatibility.

**Important Information:**

* Website + Map: [https://www.tfminecraft.net](https://www.tfminecraft.net)
* Trailer: [https://youtu.be/LtTAtTEhuTA](https://youtu.be/LtTAtTEhuTA)
* Join us: [https://discord.com/invite/tfmc](https://discord.com/invite/tfmc)');

INSERT INTO reddit_ad_subreddits (name, position, title, body, flair, images, post_url) VALUES
    ('MinecraftServer', 1, '', '', 'Advertising', true, 'https://www.reddit.com/r/MinecraftServer/comments/1xaj6os/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftRoleplay', 2, 'TFMC [Java] {Vanilla+} {Whitelist} {Medieval} {Fantasy} {Steampunk} {1.21.10}', '', 'Communities', true, 'https://www.reddit.com/r/MinecraftRoleplay/comments/1xaj79l/tfmc_java_vanilla_whitelist_medieval_fantasy/'),
    ('mcservers', 3, '', '', 'Roleplay', false, 'https://www.reddit.com/r/mcservers/comments/1xaj97o/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftServerFinder', 4, '', '', 'Advertising', true, 'https://www.reddit.com/r/MinecraftServerFinder/comments/1xaj7ol/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftServers', 5, 'TFMC [Java] [Roleplay] {Whitelist} {Medieval} {Fantasy} {Steampunk} {1.21.10}', 'TFMC is a **vanilla** Minecraft roleplay server built for players who want their choices to matter. **No mods required**. Just join, roleplay, and change the world.

**What to Expect:**

* **Medieval-Fantasy-Steampunk** hybrid theme.
* A fresh world with nations, politics, and war.
* Custom map with immersive terrain and 1000+ block build height.
* Custom mobs, dungeons, gear, and **spells / magic**.
* MMO-style progression, world events, and evolving lore.
* Roleplay-focused systems with real consequences.
* **Custom vehicle plugin unlike anything else in Minecraft** \- planes, ships, trains, and more.
* A welcoming, friendly, and diverse community.
* Four past seasons and over 5 years of Staff experience.
* Custom resource pack, vanilla compatibility.

**Important Information:**

* Trailer: [https://youtu.be/LtTAtTEhuTA](https://youtu.be/LtTAtTEhuTA)
* Join us: [https://discord.com/invite/tfmc](https://discord.com/invite/tfmc)', 'Roleplay', false, 'https://www.reddit.com/r/MinecraftServers/comments/1xaj7zc/tfmc_java_roleplay_whitelist_medieval_fantasy/'),
    ('MinecraftServerShare', 6, '', 'TFMC is a **vanilla** Minecraft roleplay server built for players who want their choices to matter. **No mods required**. Just join, roleplay, and change the world.

**What to Expect:**

* **Medieval-Fantasy-Steampunk** hybrid theme.
* A fresh world with nations, politics, and war.
* Custom map with immersive terrain and 1000+ block build height.
* Custom mobs, dungeons, gear, and **spells / magic**.
* MMO-style progression, world events, and evolving lore.
* Roleplay-focused systems with real consequences.
* **Custom vehicle plugin unlike anything else in Minecraft** \- planes, ships, trains, and more.
* A welcoming, friendly, and diverse community.
* Four past seasons and over 5 years of Staff experience.
* Custom resource pack, vanilla compatibility.

**Important Information:**

* Trailer: [https://youtu.be/LtTAtTEhuTA](https://youtu.be/LtTAtTEhuTA)
* Join us: [https://discord.com/invite/tfmc](https://discord.com/invite/tfmc)', '', true, 'https://www.reddit.com/r/MinecraftServerShare/comments/1xaj8cz/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('smp', 7, '', 'TFMC is a **vanilla** Minecraft roleplay server built for players who want their choices to matter. **No mods required**. Just join, roleplay, and change the world.

**What to Expect:**

* **Medieval-Fantasy-Steampunk** hybrid theme.
* A fresh world with nations, politics, and war.
* Custom map with immersive terrain and 1000+ block build height.
* Custom mobs, dungeons, gear, and **spells / magic**.
* MMO-style progression, world events, and evolving lore.
* Roleplay-focused systems with real consequences.
* **Custom vehicle plugin unlike anything else in Minecraft** \- planes, ships, trains, and more.
* A welcoming, friendly, and diverse community.
* Four past seasons and over 5 years of Staff experience.
* Custom resource pack, vanilla compatibility.

**Important Information:**

* Message me to join our Discord! (/tfmc)', '', true, 'https://www.reddit.com/r/smp/comments/1xaj8nm/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/');

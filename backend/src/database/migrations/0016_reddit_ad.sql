-- The weekly Reddit server ad. Staff edit it in the panel; the Discord bot
-- posts it to #bot-feed and saves the post links staff paste back.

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
    -- Empty: use the ad's title. Some subreddits want their own title format.
    title text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(title) <= 300),
    flair text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(flair) <= 64),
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

INSERT INTO reddit_ad (id) VALUES (true);

-- The posts linked in the voting text when this was set up.
INSERT INTO reddit_ad_subreddits (name, position, post_url) VALUES
    ('MinecraftServer', 1, 'https://www.reddit.com/r/MinecraftServer/comments/1xaj6os/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftRoleplay', 2, 'https://www.reddit.com/r/MinecraftRoleplay/comments/1xaj79l/tfmc_java_vanilla_whitelist_medieval_fantasy/'),
    ('mcservers', 3, 'https://www.reddit.com/r/mcservers/comments/1xaj97o/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftServerFinder', 4, 'https://www.reddit.com/r/MinecraftServerFinder/comments/1xaj7ol/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('MinecraftServers', 5, 'https://www.reddit.com/r/MinecraftServers/comments/1xaj7zc/tfmc_java_roleplay_whitelist_medieval_fantasy/'),
    ('MinecraftServerShare', 6, 'https://www.reddit.com/r/MinecraftServerShare/comments/1xaj8cz/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/'),
    ('smp', 7, 'https://www.reddit.com/r/smp/comments/1xaj8nm/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/');

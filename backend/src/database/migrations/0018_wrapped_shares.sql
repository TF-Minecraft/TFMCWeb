-- A player's public link to their Wrapped page. A page is private until its
-- player makes one, and deleting the row takes the link down.

CREATE TABLE wrapped_shares (
    edition text COLLATE "C" NOT NULL CHECK (edition ~ '^[a-z0-9-]{1,64}$'),
    player_uuid text COLLATE "C" NOT NULL CHECK (player_uuid ~ '^[0-9a-f-]{36}$'),
    token text COLLATE "C" NOT NULL UNIQUE CHECK (length(token) BETWEEN 16 AND 64),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (edition, player_uuid)
);
